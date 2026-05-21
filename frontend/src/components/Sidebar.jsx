import React from 'react';
import { LayoutDashboard, HeartPulse, Brain, Settings, Activity, User, Zap, FlaskConical } from 'lucide-react';

const Sidebar = ({ activeTab, onTabChange }) => {
  const menuItems = [
    { id: 'Dashboard',       icon: LayoutDashboard, label: 'Dashboard'      },
    { id: 'Overview',        icon: HeartPulse,      label: 'Overview'       },
    { id: 'Wellness AI',     icon: Brain,           label: 'Wellness AI'    },
    { id: 'Activity',        icon: Activity,        label: 'Activity'       },
    { id: 'Health Vitals',   icon: Zap,             label: 'Health Vitals'  },
    { id: 'Lab Reports',     icon: FlaskConical,    label: 'Lab Reports'    },
    { id: 'Health Analysis', icon: Zap,             label: 'Health Analysis'},
    { id: 'Skin Health',     icon: User,            label: 'Skin Health'    },
    { id: 'Profile',         icon: User,            label: 'Profile'        },
    { id: 'Settings',        icon: Settings,        label: 'Settings'       },
  ];

  return (
    <div className="w-64 h-screen bg-[#1e293b] border-r border-slate-800 fixed left-0 top-0 p-6 flex flex-col z-50">
      <div className="flex items-center gap-3 mb-10 px-2">
        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <HeartPulse className="text-white" size={22} />
        </div>
        <span className="text-xl font-bold text-white tracking-tight">Vital<span className="text-indigo-400">AI</span></span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onTabChange(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
              activeTab === item.id
                ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <item.icon size={18} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="mt-6 p-4 bg-[#0f172a] rounded-2xl border border-slate-800">
        <p className="text-xs font-black text-indigo-400 mb-1 uppercase tracking-widest">AI Status</p>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
          <p className="text-[10px] text-slate-500 font-bold">LLAMA 3.2 ONLINE</p>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
