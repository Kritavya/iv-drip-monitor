"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { SENDER_CODE, RECEIVER_CODE } from "@/lib/hardwareCode";

interface HardwareModalProps {
  open: boolean;
  onClose: () => void;
}

type Tab = "sender" | "receiver";

export default function HardwareModal({ open, onClose }: HardwareModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>("sender");
  const [copiedSender, setCopiedSender] = useState(false);
  const [copiedReceiver, setCopiedReceiver] = useState(false);

  const copyCode = async (tab: Tab) => {
    const code = tab === "sender" ? SENDER_CODE : RECEIVER_CODE;
    await navigator.clipboard.writeText(code);
    if (tab === "sender") {
      setCopiedSender(true);
      setTimeout(() => setCopiedSender(false), 2000);
    } else {
      setCopiedReceiver(true);
      setTimeout(() => setCopiedReceiver(false), 2000);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            key="modal"
            className="fixed inset-4 md:inset-8 lg:inset-12 z-50 flex flex-col rounded-2xl border-2 border-gray-300 bg-white shadow-2xl overflow-hidden"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                </div>
                <h2 className="text-base font-bold text-gray-900">
                  Hardware Implementation — ESP32 Source Code
                </h2>
              </div>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-700 transition-colors text-xl leading-none">
                ✕
              </button>
            </div>

            {/* Info Banner */}
            <div className="px-6 py-2.5 bg-blue-50 border-b border-blue-200 flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded border border-blue-300">
                ESP-IDF / Arduino Core 3.x
              </span>
              <span className="text-xs text-gray-600">
                Flash Sender code to each bed ESP32 · Flash Receiver code to the Master ESP32
              </span>
              <span className="text-xs font-mono text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-300">
                ⚠ Update masterMAC[] with your Master&apos;s MAC address
              </span>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 px-6 pt-4 bg-gray-50 border-b border-gray-200">
              {(["sender", "receiver"] as Tab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-5 py-2.5 text-sm font-semibold transition-all duration-200 border-b-2 ${
                    activeTab === tab
                      ? "border-blue-600 text-blue-700"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
                >
                  {tab === "sender" ? "📡 Sender Node (Bed)" : "🖥 Master Node (Receiver)"}
                </button>
              ))}
            </div>

            {/* Code Area */}
            <div className="flex-1 overflow-hidden flex flex-col px-6 pb-6 pt-4 bg-gray-50">
              <div className="flex-1 relative rounded-xl border border-gray-300 overflow-hidden">
                {/* Copy Button */}
                <button
                  onClick={() => copyCode(activeTab)}
                  className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 hover:bg-white text-xs font-medium text-gray-700 hover:text-gray-900 transition-all border border-gray-300 shadow-sm"
                >
                  {(activeTab === "sender" ? copiedSender : copiedReceiver) ? (
                    <><span>✓</span> Copied!</>
                  ) : (
                    <><span>⎘</span> Copy Code</>
                  )}
                </button>

                {/* Syntax Highlighted Code */}
                <div className="h-full overflow-auto">
                  <SyntaxHighlighter
                    language="cpp"
                    style={vscDarkPlus}
                    showLineNumbers
                    lineNumberStyle={{ color: "#334155", minWidth: "2.5em" }}
                    customStyle={{
                      margin: 0,
                      padding: "1.25rem 1rem 1.25rem 0.5rem",
                      background: "transparent",
                      fontSize: "0.78rem",
                      height: "100%",
                    }}
                    wrapLongLines={false}
                  >
                    {activeTab === "sender" ? SENDER_CODE : RECEIVER_CODE}
                  </SyntaxHighlighter>
                </div>
              </div>

              {/* Architecture note */}
              <div className="mt-3 px-3 py-2.5 rounded-xl border border-gray-200 bg-white text-xs text-gray-600 leading-relaxed">
                <strong className="text-gray-800">Architecture Note:</strong> Each Sender broadcasts its{" "}
                <code className="text-blue-700 bg-blue-50 px-1 rounded border border-blue-200">IVDataPacket</code> struct using{" "}
                <code className="text-blue-700 bg-blue-50 px-1 rounded border border-blue-200">esp_now_send()</code>. The Master receives
                all packets via the{" "}
                <code className="text-blue-700 bg-blue-50 px-1 rounded border border-blue-200">OnDataRecv</code> callback — no Wi-Fi router required.
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
