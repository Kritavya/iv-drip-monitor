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
            className="fixed inset-4 md:inset-8 lg:inset-16 z-50 flex flex-col rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl shadow-black/60 overflow-hidden"
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/80">
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-red-500" />
                  <span className="w-3 h-3 rounded-full bg-yellow-500" />
                  <span className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <h2 className="text-base font-bold text-white tracking-wide">
                  🔧 Hardware Implementation — ESP32 Source Code
                </h2>
              </div>
              <button
                onClick={onClose}
                className="text-slate-400 hover:text-white transition-colors text-xl leading-none"
              >
                ✕
              </button>
            </div>

            {/* Info Banner */}
            <div className="px-6 py-3 bg-indigo-950/50 border-b border-indigo-800/30 flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-indigo-300 bg-indigo-500/20 px-2 py-0.5 rounded-full border border-indigo-500/30">
                ESP-IDF / Arduino Core 3.x
              </span>
              <span className="text-xs text-slate-400">
                Flash Sender code to each bed ESP32 · Flash Receiver code to the Master ESP32
              </span>
              <span className="text-xs font-mono text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded border border-yellow-500/20">
                ⚠ Update masterMAC[] with your Master's MAC address
              </span>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 px-6 pt-4">
              {(["sender", "receiver"] as Tab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-5 py-2 rounded-t-lg text-sm font-semibold transition-all duration-200 ${
                    activeTab === tab
                      ? "bg-slate-800 text-cyan-300 border border-b-0 border-slate-700"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {tab === "sender" ? "📡 Sender Node (Bed)" : "🖥 Master Node (Receiver)"}
                </button>
              ))}
            </div>

            {/* Code Area */}
            <div className="flex-1 overflow-hidden flex flex-col px-6 pb-6">
              <div className="flex-1 relative rounded-b-xl rounded-tr-xl border border-slate-700 overflow-hidden">
                {/* Copy Button */}
                <button
                  onClick={() => copyCode(activeTab)}
                  className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-xs font-medium text-slate-300 hover:text-white transition-all border border-slate-600/50 backdrop-blur"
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
              <div className="mt-3 px-3 py-2.5 rounded-xl border border-slate-700/40 bg-slate-900/50 text-xs text-slate-400 leading-relaxed">
                <strong className="text-slate-300">Architecture Note:</strong> Each Sender broadcasts its{" "}
                <code className="text-cyan-400 bg-slate-800 px-1 rounded">IVDataPacket</code> struct using{" "}
                <code className="text-cyan-400 bg-slate-800 px-1 rounded">esp_now_send()</code>. The Master receives
                all packets via the{" "}
                <code className="text-cyan-400 bg-slate-800 px-1 rounded">OnDataRecv</code> callback and identifies
                senders by their MAC address — no Wi-Fi router required.
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
