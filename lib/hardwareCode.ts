export const SENDER_CODE = `// ============================================================
//  ESP32 IV Drip Monitor — SENDER NODE (Bed Unit)
//  ESP32 Arduino Core 3.x | ESP-NOW Protocol
//  Compatible with: ESP32, ESP32-S2, ESP32-S3, ESP32-C3
// ============================================================
#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>

// ── Pin Configuration ────────────────────────────────────────
#define DRIP_SENSOR_PIN  4   // IR sensor or button simulating drop
#define STATUS_LED_PIN   2   // Onboard LED for TX feedback
#define BED_ID           1   // Change per node: 1, 2, 3 …

// ── Master Node MAC Address ──────────────────────────────────
// Replace with the actual MAC of your Master (Receiver) ESP32
uint8_t masterMAC[] = { 0xAA, 0xBB, 0xCC, 0xDD, 0xEE, 0xFF };

// ── Data Packet Structure ────────────────────────────────────
typedef struct {
  uint8_t  bedId;
  uint32_t dropCount;
  float    flowRate;    // drops per minute
  int8_t   batteryPct; // simulated battery %
} IVDataPacket;

// ── State ────────────────────────────────────────────────────
static IVDataPacket packet;
static uint32_t     lastDropTime  = 0;
static uint32_t     dropIntervals[5] = {0};
static uint8_t      intervalIdx   = 0;

// ── ESP-NOW Send Callback (Core 3.x Signature) ───────────────
// NOTE: Core 3.x changed the callback signature. Use this exact form.
void OnDataSent(const wifi_tx_info_t *mac_info, esp_now_send_status_t status) {
  bool ok = (status == ESP_NOW_SEND_SUCCESS);
  digitalWrite(STATUS_LED_PIN, ok ? HIGH : LOW);

  Serial.printf("[TX] BED-%d | Drop#%lu | Status: %s\\n",
    packet.bedId, packet.dropCount,
    ok ? "DELIVERED" : "FAILED");

  // Blink LED briefly
  delay(50);
  digitalWrite(STATUS_LED_PIN, LOW);
}

// ── Compute Rolling Flow Rate ────────────────────────────────
float computeFlowRate(uint32_t nowMs) {
  uint32_t elapsed = nowMs - lastDropTime;
  dropIntervals[intervalIdx++ % 5] = elapsed;

  uint32_t sum = 0; uint8_t cnt = 0;
  for (uint8_t i = 0; i < 5; i++) {
    if (dropIntervals[i] > 0) { sum += dropIntervals[i]; cnt++; }
  }
  if (cnt == 0 || sum == 0) return 0.0f;
  float avgMs = (float)sum / cnt;
  return 60000.0f / avgMs; // drops per minute
}

// ── Setup ────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  pinMode(DRIP_SENSOR_PIN, INPUT_PULLUP);
  pinMode(STATUS_LED_PIN,  OUTPUT);

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();

  // Print own MAC so you can configure master's peer list
  Serial.printf("[INFO] Sender MAC: %s\\n", WiFi.macAddress().c_str());

  if (esp_now_init() != ESP_OK) {
    Serial.println("[ERROR] ESP-NOW init failed. Restarting…");
    delay(1000); ESP.restart();
  }

  // Register send callback — Core 3.x signature
  esp_now_register_send_cb(OnDataSent);

  // Register peer (Master Node)
  esp_now_peer_info_t peerInfo = {};
  memcpy(peerInfo.peer_addr, masterMAC, 6);
  peerInfo.channel = 0;
  peerInfo.encrypt = false;

  if (esp_now_add_peer(&peerInfo) != ESP_OK) {
    Serial.println("[ERROR] Failed to add peer.");
  }

  packet.bedId      = BED_ID;
  packet.dropCount  = 0;
  packet.flowRate   = 0.0f;
  packet.batteryPct = 90;

  Serial.printf("[INFO] BED-%d Sender ready.\\n", BED_ID);
}

// ── Loop ─────────────────────────────────────────────────────
void loop() {
  // Detect falling edge on sensor pin (active-low)
  static bool lastState = HIGH;
  bool curState = digitalRead(DRIP_SENSOR_PIN);

  if (lastState == HIGH && curState == LOW) {
    uint32_t now = millis();
    packet.flowRate  = computeFlowRate(now);
    packet.dropCount++;
    packet.batteryPct = max(0, (int)packet.batteryPct - 1); // simulate drain
    lastDropTime = now;

    // Send ESP-NOW packet
    esp_err_t result = esp_now_send(masterMAC,
                                    (uint8_t *)&packet,
                                    sizeof(IVDataPacket));

    if (result != ESP_OK) {
      Serial.printf("[ERROR] Send error: %s\\n", esp_err_to_name(result));
    }

    delay(50); // debounce
  }

  lastState = curState;
  delay(10);
}`;

export const RECEIVER_CODE = `// ============================================================
//  ESP32 IV Drip Monitor — MASTER NODE (Receiver / Dashboard)
//  ESP32 Arduino Core 3.x | ESP-NOW Protocol
// ============================================================
#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>

// ── Maximum Sender Nodes ─────────────────────────────────────
#define MAX_BEDS 8

// ── Matching Packet Structure ────────────────────────────────
typedef struct {
  uint8_t  bedId;
  uint32_t dropCount;
  float    flowRate;
  int8_t   batteryPct;
} IVDataPacket;

// ── Per-Bed Record ───────────────────────────────────────────
typedef struct {
  uint8_t  mac[6];
  uint32_t lastDropCount;
  float    lastFlowRate;
  int8_t   lastBattery;
  uint32_t lastSeen;   // millis() timestamp
  bool     active;
} BedRecord;

static BedRecord beds[MAX_BEDS] = {};
static uint8_t   bedCount = 0;

// ── Helper: MAC → printable string ──────────────────────────
String macToStr(const uint8_t *mac) {
  char buf[18];
  snprintf(buf, sizeof(buf), "%02X:%02X:%02X:%02X:%02X:%02X",
           mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
  return String(buf);
}

// ── Find or register a sender by MAC ────────────────────────
static int findOrAdd(const uint8_t *mac) {
  for (int i = 0; i < bedCount; i++) {
    if (memcmp(beds[i].mac, mac, 6) == 0) return i;
  }
  if (bedCount >= MAX_BEDS) return -1; // table full
  memcpy(beds[bedCount].mac, mac, 6);
  beds[bedCount].active = true;
  return bedCount++;
}

// ── ESP-NOW Receive Callback ─────────────────────────────────
void OnDataRecv(const esp_now_recv_info_t *recv_info,
                const uint8_t *data, int len) {

  if (len != sizeof(IVDataPacket)) {
    Serial.println("[WARN] Received malformed packet, ignoring.");
    return;
  }

  IVDataPacket pkt;
  memcpy(&pkt, data, sizeof(IVDataPacket));

  const uint8_t *senderMAC = recv_info->src_addr;
  int idx = findOrAdd(senderMAC);
  if (idx < 0) {
    Serial.println("[WARN] Bed table full — ignoring packet.");
    return;
  }

  beds[idx].lastDropCount = pkt.dropCount;
  beds[idx].lastFlowRate  = pkt.flowRate;
  beds[idx].lastBattery   = pkt.batteryPct;
  beds[idx].lastSeen      = millis();

  // Print formatted dashboard to Serial Monitor
  Serial.println("┌─────────────────────────────────────────────┐");
  Serial.printf ("│ BED-%-2d  MAC: %-17s         │\\n",
                 pkt.bedId, macToStr(senderMAC).c_str());
  Serial.println("├─────────────────────────────────────────────┤");
  Serial.printf ("│  Drop Count : %-6lu                         │\\n",
                 pkt.dropCount);
  Serial.printf ("│  Flow Rate  : %-6.1f drops/min              │\\n",
                 pkt.flowRate);
  Serial.printf ("│  Battery    : %-3d%%                          │\\n",
                 pkt.batteryPct);
  Serial.printf ("│  RSSI       : %-4d dBm                       │\\n",
                 recv_info->rx_ctrl->rssi);
  Serial.println("└─────────────────────────────────────────────┘");
  Serial.println();
}

// ── Print summary of all known beds every 5 s ───────────────
static uint32_t lastSummary = 0;
void printSummary() {
  if (millis() - lastSummary < 5000 || bedCount == 0) return;
  lastSummary = millis();

  Serial.println("\\n══════ MASTER DASHBOARD SUMMARY ══════");
  for (int i = 0; i < bedCount; i++) {
    uint32_t age = (millis() - beds[i].lastSeen) / 1000;
    Serial.printf("BED-%d | Drops: %lu | %.1f d/min | Bat:%d%% | Last: %lus ago\\n",
      i + 1,
      beds[i].lastDropCount,
      beds[i].lastFlowRate,
      beds[i].lastBattery,
      age);
  }
  Serial.println("══════════════════════════════════════\\n");
}

// ── Setup ────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();

  Serial.printf("[INFO] Master MAC: %s\\n", WiFi.macAddress().c_str());
  Serial.println("[INFO] Copy this MAC into each Sender's masterMAC[]");

  if (esp_now_init() != ESP_OK) {
    Serial.println("[ERROR] ESP-NOW init failed. Restarting…");
    delay(1000); ESP.restart();
  }

  esp_now_register_recv_cb(OnDataRecv);
  Serial.println("[INFO] Master Node ready — waiting for packets…\\n");
}

// ── Loop ─────────────────────────────────────────────────────
void loop() {
  printSummary();
  delay(100);
}`;
