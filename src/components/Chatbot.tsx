import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Bot, User, Sparkles, BrainCircuit, Loader2 } from 'lucide-react';
import Markdown from 'react-markdown';
import { chatWithGemini } from '../lib/gemini';
import type { ChatMessage } from '../types';

export const Chatbot = () => {
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    { id: '1', role: 'model', text: '¡Hola! Soy tu asistente de RutaGO. ¿En qué puedo ayudarte hoy con la gestión de tu flota?', timestamp: new Date() }
  ]);
  const [input, setInput] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [highThinking, setHighThinking] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await chatWithGemini([...messages, userMsg], highThinking);
      const modelMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: response,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, modelMsg]);
    } catch (error) {
      console.error(error);
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: 'Lo siento, hubo un error al procesar tu solicitud. Por favor intenta de nuevo.',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-8 h-[calc(100vh-64px)] flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display font-bold text-2xl">Asistente Inteligente</h3>
          <p className="text-sm text-gray-500">Optimiza tu flota con el poder de Gemini</p>
        </div>
        <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-gray-200">
          <button 
            onClick={() => setHighThinking(false)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${!highThinking ? 'bg-glacier-blue text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
          >
            Flash (Rápido)
          </button>
          <button 
            onClick={() => setHighThinking(true)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${highThinking ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
          >
            <BrainCircuit size={14} /> Pro (Razonamiento)
          </button>
        </div>
      </div>

      <div className="flex-1 glass-card flex flex-col overflow-hidden">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-glacier-blue text-white' : 'bg-gray-100 text-glacier-blue'}`}>
                  {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
                </div>
                <div className={`max-w-[80%] p-4 rounded-2xl ${msg.role === 'user' ? 'bg-glacier-blue text-white rounded-tr-none' : 'bg-gray-50 text-gray-800 rounded-tl-none'}`}>
                  <div className="markdown-body text-sm leading-relaxed">
                    <Markdown>{msg.text}</Markdown>
                  </div>
                  <p className={`text-[10px] mt-2 opacity-50 ${msg.role === 'user' ? 'text-right' : ''}`}>
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {isLoading && (
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-glacier-blue">
                <Loader2 size={20} className="animate-spin" />
              </div>
              <div className="bg-gray-50 p-4 rounded-2xl rounded-tl-none flex items-center gap-2">
                <span className="text-sm text-gray-500">Gemini está pensando...</span>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-100 bg-white/50">
          <div className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Pregunta sobre el estado de la flota, rutas o mantenimiento..."
              className="w-full pl-6 pr-16 py-4 bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-glacier-blue focus:border-transparent transition-all shadow-sm"
            />
            <button 
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-3 bg-glacier-blue text-white rounded-xl hover:bg-glacier-blue/90 disabled:opacity-50 transition-all"
            >
              <Send size={20} />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-4 text-[10px] text-gray-400 font-medium uppercase tracking-widest">
            <span className="flex items-center gap-1"><Sparkles size={10} /> Sugerencia: "¿Cuál es el vehículo más eficiente?"</span>
            <span className="flex items-center gap-1"><Sparkles size={10} /> Sugerencia: "Analiza gastos de combustible"</span>
          </div>
        </div>
      </div>
    </div>
  );
};
