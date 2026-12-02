"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { 
  ChevronLeft, ChevronRight, CheckCircle, 
  Circle, Calendar, DollarSign, LayoutList, Plus, X
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";

type Task = {
  id: string;
  category: string;
  task_name: string;
  priority: string;
  difficulty: string;
  author: string;
  assignee: string;
  is_completed: boolean;
  in_progress: boolean;
  planned_date: string | null;
  completed_at: string | null;
  created_at: string;
};

type View = "plan" | "completed" | "calendar" | "finances";

const SECTORS = [
  { value: "Арт / Текстуры", bg: "bg-orange-200", text: "text-orange-800" },
  { value: "Код", bg: "bg-sky-200", text: "text-sky-800" },
  { value: "Звук / Музыка", bg: "bg-purple-200", text: "text-purple-800" },
  { value: "Биом", bg: "bg-green-200", text: "text-green-800" },
  { value: "Анимация", bg: "bg-blue-600", text: "text-white" },
];

function getSectorStyle(category: string) {
  const s = SECTORS.find(x => x.value === category);
  return s ? { bg: s.bg, text: s.text } : { bg: "bg-slate-600", text: "text-white" };
}

export default function Home() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeView, setActiveView] = useState<View>("plan");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [totalSum, setTotalSum] = useState<number>(0);
  const [newTask, setNewTask] = useState({ 
    category: "", task_name: "", priority: "средний", difficulty: "1", assignee: ""
  });
  const [addError, setAddError] = useState("");
  
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState<string>("");
  const [modalTasks, setModalTasks] = useState<Task[]>([]);
  const [modalNewTask, setModalNewTask] = useState({ 
    category: "", task_name: "", priority: "средний", difficulty: "1", assignee: ""
  });

  useEffect(() => { fetchData(); }, [activeView]);

  useEffect(() => {
    const loadAll = async () => {
      const { data } = await supabase.from("tasks").select("*");
      if (data) setAllTasks(data);
    };
    loadAll();
  }, []);

  const fetchData = async () => {
    if (activeView === "finances") {
      const { data } = await supabase.from("finances").select("total_sum").single();
      if (data) setTotalSum(data.total_sum || 0);
      return;
    }

    let query = supabase.from("tasks").select("*");
    if (activeView === "plan") query = query.eq("is_completed", false);
    else if (activeView === "completed") query = query.eq("is_completed", true).order("completed_at", { ascending: false });

    const { data, error } = await query;
    if (error) { console.error("Fetch error:", error); return; }
    if (data) {
      if (activeView === "plan") {
        const sorted = [...data].sort((a, b) => {
          const pw = (p: string) => {
            if (!p) return 5;
            const s = p.toLowerCase();
            if (s.includes("высокий")) return 1;
            if (s.includes("средний")) return 2;
            if (s.includes("низкий")) return 3;
            if (s.includes("ростик")) return 4;
            return 5;
          };
          return pw(a.priority) - pw(b.priority);
        });
        setTasks(sorted);
      } else setTasks(data);
    }
  };

  const handleAddTask = async () => {
    setAddError("");
    if (!newTask.task_name.trim()) { setAddError("Введите название задачи"); return; }
    if (!newTask.category) { setAddError("Выберите сектор"); return; }

    const { error } = await supabase.from("tasks").insert([{
      category: newTask.category,
      task_name: newTask.task_name,
      priority: newTask.priority,
      difficulty: newTask.difficulty,
      assignee: newTask.assignee || "",
      is_completed: false,
      in_progress: false,
    }]);

    if (error) { setAddError("Ошибка: " + error.message); return; }

    setNewTask({ category: "", task_name: "", priority: "средний", difficulty: "1", assignee: "" });
    fetchData();
    const { data } = await supabase.from("tasks").select("*");
    if (data) setAllTasks(data);
  };

  const toggleInProgress = async (task: Task) => {
    await supabase.from("tasks").update({ in_progress: !task.in_progress }).eq("id", task.id);
    fetchData();
    const { data } = await supabase.from("tasks").select("*");
    if (data) setAllTasks(data);
  };

  const toggleCompleted = async (task: Task) => {
    const now = new Date().toISOString();
    await supabase.from("tasks").update({ 
      is_completed: !task.is_completed,
      completed_at: !task.is_completed ? now : null
    }).eq("id", task.id);
    fetchData();
    const { data } = await supabase.from("tasks").select("*");
    if (data) setAllTasks(data);
  };

  const openDayModal = async (day: number) => {
    const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    setModalDate(dateStr);
    setSelectedDay(`${calYear}-${calMonth}-${day}`);
    
    const { data } = await supabase.from("tasks").select("*").eq("planned_date", dateStr);
    setModalTasks(data || []);
    setModalOpen(true);
  };

  const addModalTask = async () => {
    if (!modalNewTask.task_name.trim()) return;
    if (!modalNewTask.category) return;

    const { error } = await supabase.from("tasks").insert([{
      category: modalNewTask.category,
      task_name: modalNewTask.task_name,
      priority: modalNewTask.priority,
      difficulty: modalNewTask.difficulty,
      assignee: modalNewTask.assignee || "",
      planned_date: modalDate,
      is_completed: false,
      in_progress: false,
    }]);

    if (error) { console.error("Modal add error:", error); return; }

    setModalNewTask({ category: "", task_name: "", priority: "средний", difficulty: "1", assignee: "" });
    
    const { data } = await supabase.from("tasks").select("*").eq("planned_date", modalDate);
    setModalTasks(data || []);
    
    const { data: allData } = await supabase.from("tasks").select("*");
    if (allData) setAllTasks(allData);
  };

  const toggleModalTaskCompleted = async (task: Task) => {
    const now = new Date().toISOString();
    await supabase.from("tasks").update({ 
      is_completed: !task.is_completed,
      completed_at: !task.is_completed ? now : null
    }).eq("id", task.id);
    
    const { data } = await supabase.from("tasks").select("*").eq("planned_date", modalDate);
    setModalTasks(data || []);
    
    fetchData();
    const { data: allData } = await supabase.from("tasks").select("*");
    if (allData) setAllTasks(allData);
  };

  const updateFinance = async (value: number) => {
    setTotalSum(value);
    const { data } = await supabase.from("finances").select("id").single();
    if (data) await supabase.from("finances").update({ total_sum: value }).eq("id", data.id);
  };

  const sasha = Math.round(totalSum * 0.32);
  const stepa = Math.round(totalSum * 0.32);
  const rostik = Math.round(totalSum * 0.20);
  const server = totalSum - sasha - stepa - rostik;

  const firstDay = new Date(calYear, calMonth, 1);
  const lastDay = new Date(calYear, calMonth + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = lastDay.getDate();
  const now = new Date();

  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const plannedByDay: Record<string, Task[]> = {};
  allTasks.forEach(t => {
    if (t.planned_date) {
      if (!plannedByDay[t.planned_date]) plannedByDay[t.planned_date] = [];
      plannedByDay[t.planned_date].push(t);
    }
  });

  const monthName = format(new Date(calYear, calMonth, 1), "LLLL yyyy", { locale: ru });
  const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

  const prevMonth = () => calMonth === 0 ? (setCalMonth(11), setCalYear(calYear - 1)) : setCalMonth(calMonth - 1);
  const nextMonth = () => calMonth === 11 ? (setCalMonth(0), setCalYear(calYear + 1)) : setCalMonth(calMonth + 1);

  const menuItems: { id: View; label: string; icon: any }[] = [
    { id: "plan", label: "План", icon: LayoutList },
    { id: "completed", label: "Выполненные работы", icon: CheckCircle },
    { id: "calendar", label: "План работы по датам", icon: Calendar },
    { id: "finances", label: "Финансы", icon: DollarSign },
  ];

  return (
    <div className="flex h-screen bg-slate-950 text-blue-50 font-sans overflow-hidden">
      {/* Боковая шторка */}
      <aside className={`relative flex flex-col bg-gradient-to-b from-blue-950 via-purple-950 to-slate-950 border-r border-purple-500/20 transition-all duration-300 ease-in-out ${sidebarOpen ? "w-72" : "w-20"}`}>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="absolute -right-3 top-6 bg-purple-600 hover:bg-purple-500 text-white p-1.5 rounded-full shadow-lg border border-purple-400/30 transition-colors z-10">
          {sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        </button>
        <div className="p-6 flex items-center gap-3 border-b border-purple-500/20">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center font-bold text-white">T</div>
          {sidebarOpen && <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">TaskManager</span>}
        </div>
        <nav className="flex-1 p-4 space-y-2">
          {menuItems.map((item) => (
            <button key={item.id} onClick={() => setActiveView(item.id)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${activeView === item.id ? "bg-purple-600/30 text-purple-200 border border-purple-500/40 shadow-[0_0_15px_rgba(168,85,247,0.2)]" : "hover:bg-blue-900/30 text-blue-200/70 hover:text-blue-100"}`}>
              <item.icon size={20} className={activeView === item.id ? "text-purple-400" : "text-blue-400/70"} />
              {sidebarOpen && <span className="font-medium">{item.label}</span>}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-purple-900/20 via-slate-950 to-slate-950">
        <header className="h-16 border-b border-purple-500/20 flex items-center px-8 bg-slate-950/50 backdrop-blur-sm">
          <h1 className="text-2xl font-bold text-white">{menuItems.find(m => m.id === activeView)?.label}</h1>
        </header>

        <div className="flex-1 overflow-auto p-8">
          {/* ===== ПЛАН ===== */}
          {activeView === "plan" && (
            <div className="space-y-6">
              {/* Форма добавления в одну строку */}
              <div className="bg-slate-900/50 border border-purple-500/20 rounded-2xl p-6 backdrop-blur-sm">
                <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
                  <select className="bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500" value={newTask.category} onChange={e => setNewTask({...newTask, category: e.target.value})}>
                    <option value="">Сектор</option>
                    {SECTORS.map(s => <option key={s.value} value={s.value}>{s.value}</option>)}
                  </select>
                  <input placeholder="Задача" className="md:col-span-2 bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500" value={newTask.task_name} onChange={e => setNewTask({...newTask, task_name: e.target.value})} />
                  <select className="bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500" value={newTask.priority} onChange={e => setNewTask({...newTask, priority: e.target.value})}>
                    <option>высокий</option><option>средний</option><option>низкий</option><option>Ростик</option>
                  </select>
                  <select className="bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500" value={newTask.difficulty} onChange={e => setNewTask({...newTask, difficulty: e.target.value})}>
                    <option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option>
                  </select>
                  <select className="bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500" value={newTask.assignee} onChange={e => setNewTask({...newTask, assignee: e.target.value})}>
                    <option value="">Исполнитель</option>
                    <option>Саша</option><option>Стёпа</option><option>Стёпа и Саша</option>
                  </select>
                  <button onClick={handleAddTask} className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white rounded-lg px-3 py-2 text-sm font-medium flex items-center justify-center gap-2 transition-all">
                    <Plus size={16} /> Добавить
                  </button>
                </div>
                {addError && <div className="mt-3 text-red-400 text-sm bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-2">⚠️ {addError}</div>}
              </div>

              {/* ПРОСТОЙ СПИСОК ЗАДАЧ С ФЛАЖКОМ СПРАВА */}
              <div className="bg-slate-900/50 border border-purple-500/20 rounded-2xl overflow-hidden backdrop-blur-sm">
                <div className="divide-y divide-purple-500/10">
                  {tasks.map((task) => {
                    const sector = getSectorStyle(task.category);
                    return (
                      <div 
                        key={task.id} 
                        className={`flex items-center gap-4 p-4 transition-colors ${
                          task.in_progress ? "bg-yellow-500/10" : "hover:bg-purple-500/5"
                        }`}
                      >
                        {/* Текст задачи */}
                        <div className="flex-1 flex items-center gap-3 flex-wrap">
                          <span className={`px-2 py-1 rounded-md text-xs font-medium ${sector.bg} ${sector.text}`}>
                            {task.category}
                          </span>
                          <span className={`font-medium ${task.in_progress ? "text-yellow-200" : "text-white"}`}>
                            {task.task_name}
                          </span>
                          <span className={`px-2 py-1 rounded-md text-xs font-medium ${
                            task.priority === "высокий" ? "bg-red-500/20 text-red-300" :
                            task.priority === "средний" ? "bg-yellow-500/20 text-yellow-300" :
                            task.priority === "низкий" ? "bg-green-500/20 text-green-300" :
                            "bg-purple-500/20 text-purple-300"
                          }`}>
                            {task.priority}
                          </span>
                          <span className="text-slate-400 text-sm">Сложн: {task.difficulty}</span>
                          {task.assignee && (
                            <span className="px-2 py-1 rounded-md text-xs font-medium bg-blue-500/20 text-blue-200">
                              {task.assignee}
                            </span>
                          )}
                        </div>
                        
                        {/* Флажок выполнения справа */}
                        <button 
                          onClick={() => toggleCompleted(task)} 
                          className="flex-shrink-0 text-purple-400 hover:text-purple-300 transition-colors"
                          title="Отметить выполненным"
                        >
                          <Circle size={24} />
                        </button>
                      </div>
                    );
                  })}
                  {tasks.length === 0 && (
                    <div className="p-8 text-center text-slate-400">
                      Нет задач. Добавьте первую!
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ===== ВЫПОЛНЕННЫЕ РАБОТЫ ===== */}
          {activeView === "completed" && (
            <div className="bg-slate-900/50 border border-purple-500/20 rounded-2xl overflow-hidden backdrop-blur-sm">
              <table className="w-full text-left">
                <thead className="bg-purple-950/40 text-purple-200 text-sm uppercase tracking-wider">
                  <tr>
                    <th className="p-4">Сектор</th>
                    <th className="p-4">Задача</th>
                    <th className="p-4">Приоритет</th>
                    <th className="p-4">Сложность</th>
                    <th className="p-4">Дата выполнения</th>
                    <th className="p-4">Исполнитель</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-500/10">
                  {tasks.map((task) => {
                    const sector = getSectorStyle(task.category);
                    return (
                      <tr key={task.id} className="hover:bg-purple-500/5 transition-colors opacity-80">
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-md text-xs font-medium ${sector.bg} ${sector.text}`}>
                            {task.category}
                          </span>
                        </td>
                        <td className="p-4 font-medium text-white line-through decoration-purple-500/50">{task.task_name}</td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-md text-xs font-medium ${
                            task.priority === "высокий" ? "bg-red-500/20 text-red-300" :
                            task.priority === "средний" ? "bg-yellow-500/20 text-yellow-300" :
                            task.priority === "низкий" ? "bg-green-500/20 text-green-300" :
                            "bg-purple-500/20 text-purple-300"
                          }`}>
                            {task.priority}
                          </span>
                        </td>
                        <td className="p-4 text-slate-400">{task.difficulty}</td>
                        <td className="p-4 text-purple-300">
                          {task.completed_at ? format(new Date(task.completed_at), "dd.MM.yyyy HH:mm", { locale: ru }) : "-"}
                        </td>
                        <td className="p-4">
                          {task.assignee && (
                            <span className="px-2 py-1 rounded-md text-xs font-medium bg-blue-500/20 text-blue-200">
                              {task.assignee}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {tasks.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        Пока нет выполненных задач
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ===== ПЛАН РАБОТЫ ПО ДАТАМ (КАЛЕНДАРЬ) ===== */}
          {activeView === "calendar" && (
            <div className="max-w-5xl mx-auto">
              <div className="flex items-center justify-between mb-6 bg-slate-900/50 border border-purple-500/20 rounded-2xl p-4 backdrop-blur-sm">
                <button onClick={prevMonth} className="px-4 py-2 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/30 transition-all">←</button>
                <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400 capitalize">{monthName}</h2>
                <button onClick={nextMonth} className="px-4 py-2 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/30 transition-all">→</button>
              </div>

              <div className="grid grid-cols-7 gap-2 mb-2">
                {weekdays.map(w => <div key={w} className="text-center text-sm font-semibold text-purple-300 uppercase py-2">{w}</div>)}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {cells.map((day, idx) => {
                  if (day === null) return <div key={idx} className="aspect-square rounded-xl bg-slate-900/20 border border-transparent" />;
                  const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                  const dayPlanned = plannedByDay[dateStr] || [];
                  const isToday = day === now.getDate() && calMonth === now.getMonth() && calYear === now.getFullYear();

                  return (
                    <button
                      key={idx}
                      onDoubleClick={() => openDayModal(day)}
                      className={`aspect-square rounded-xl p-2 flex flex-col items-center justify-start transition-all border ${
                        isToday ? "bg-blue-600/30 border-blue-400/50" : "bg-slate-900/40 border-purple-500/10 hover:border-purple-500/40"
                      }`}
                    >
                      <span className={`text-sm font-semibold ${isToday ? "text-blue-300" : "text-slate-300"}`}>{day}</span>
                      {dayPlanned.length > 0 && (
                        <div className="mt-2 flex flex-col gap-1 w-full">
                          {dayPlanned.slice(0, 3).map(t => (
                            <div key={t.id} className={`text-[10px] truncate px-1.5 py-0.5 rounded ${t.is_completed ? "bg-emerald-500/20 text-emerald-300 line-through" : "bg-purple-500/20 text-purple-200"}`}>
                              {t.task_name}
                            </div>
                          ))}
                          {dayPlanned.length > 3 && <div className="text-[10px] text-slate-400 text-center">+{dayPlanned.length - 3}</div>}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-center text-slate-500 text-sm mt-4">💡 Двойной клик по дню — открыть план</p>
            </div>
          )}

          {/* ===== ФИНАНСЫ ===== */}
          {activeView === "finances" && (
            <div className="max-w-2xl mx-auto space-y-8">
              <div className="bg-slate-900/50 border border-purple-500/20 rounded-2xl p-8 backdrop-blur-sm text-center">
                <label className="block text-sm font-medium text-purple-300 mb-2">Общая сумма</label>
                <input type="number" value={totalSum} onChange={(e) => updateFinance(Number(e.target.value))} className="w-full bg-slate-800 border border-purple-500/30 rounded-xl px-4 py-4 text-3xl font-bold text-center text-white focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { name: "Саша", value: sasha, color: "from-blue-600 to-blue-400", percent: "32%" },
                  { name: "Стёпа", value: stepa, color: "from-purple-600 to-purple-400", percent: "32%" },
                  { name: "Ростик", value: rostik, color: "from-pink-600 to-pink-400", percent: "20%" },
                  { name: "Сервер", value: server, color: "from-emerald-600 to-emerald-400", percent: "Остаток" },
                ].map((item, idx) => (
                  <div key={idx} className="bg-slate-900/50 border border-purple-500/20 rounded-2xl p-6 backdrop-blur-sm hover:border-purple-500/40 transition-all">
                    <div className="flex justify-between items-start mb-4">
                      <span className="text-slate-400 font-medium">{item.name}</span>
                      <span className="text-xs bg-slate-800 px-2 py-1 rounded text-slate-300">{item.percent}</span>
                    </div>
                    <div className={`text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r ${item.color}`}>{item.value.toLocaleString("ru-RU")} ₽</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ===== МОДАЛЬНОЕ ОКНО КАЛЕНДАРЯ ===== */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-purple-500/30 rounded-2xl p-6 w-full max-w-3xl max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">
                План на {format(parseISO(modalDate), "d MMMM yyyy", { locale: ru })}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white"><X size={24} /></button>
            </div>

            {/* Форма добавления в модалке */}
            <div className="bg-slate-800/50 border border-purple-500/20 rounded-xl p-4 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                <select className="bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm" value={modalNewTask.category} onChange={e => setModalNewTask({...modalNewTask, category: e.target.value})}>
                  <option value="">Сектор</option>
                  {SECTORS.map(s => <option key={s.value} value={s.value}>{s.value}</option>)}
                </select>
                <input placeholder="Задача" className="md:col-span-2 bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm" value={modalNewTask.task_name} onChange={e => setModalNewTask({...modalNewTask, task_name: e.target.value})} />
                <select className="bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm" value={modalNewTask.priority} onChange={e => setModalNewTask({...modalNewTask, priority: e.target.value})}>
                  <option>высокий</option><option>средний</option><option>низкий</option><option>Ростик</option>
                </select>
                <select className="bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm" value={modalNewTask.difficulty} onChange={e => setModalNewTask({...modalNewTask, difficulty: e.target.value})}>
                  <option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option>
                </select>
                <button onClick={addModalTask} className="bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg px-3 py-2 text-sm font-medium flex items-center justify-center gap-2">
                  <Plus size={16} /> Добавить
                </button>
              </div>
              <div className="mt-3">
                <select className="w-full bg-slate-800 border border-purple-500/30 rounded-lg px-3 py-2 text-sm" value={modalNewTask.assignee} onChange={e => setModalNewTask({...modalNewTask, assignee: e.target.value})}>
                  <option value="">Исполнитель</option>
                  <option>Саша</option><option>Стёпа</option><option>Стёпа и Саша</option>
                </select>
              </div>
            </div>

            {/* Список задач на эту дату */}
            <div className="space-y-2">
              {modalTasks.map(task => {
                const sector = getSectorStyle(task.category);
                return (
                  <div key={task.id} className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${task.is_completed ? "bg-emerald-500/10 border-emerald-500/30" : "bg-slate-800/50 border-purple-500/10"}`}>
                    <button onClick={() => toggleModalTaskCompleted(task)} className={`flex-shrink-0 ${task.is_completed ? "text-emerald-400" : "text-slate-500 hover:text-purple-400"}`}>
                      {task.is_completed ? <CheckCircle size={20} /> : <Circle size={20} />}
                    </button>
                    <span className={`px-2 py-1 rounded-md text-xs font-medium ${sector.bg} ${sector.text}`}>{task.category}</span>
                    <span className={`flex-1 font-medium ${task.is_completed ? "line-through text-slate-400" : "text-white"}`}>{task.task_name}</span>
                    <span className={`px-2 py-1 rounded-md text-xs font-medium ${task.priority === "высокий" ? "bg-red-500/20 text-red-300" : task.priority === "средний" ? "bg-yellow-500/20 text-yellow-300" : task.priority === "низкий" ? "bg-green-500/20 text-green-300" : "bg-purple-500/20 text-purple-300"}`}>{task.priority}</span>
                    <span className="text-slate-400 text-sm">Сложн: {task.difficulty}</span>
                    {task.assignee && <span className="px-2 py-1 rounded-md text-xs font-medium bg-blue-500/20 text-blue-200">{task.assignee}</span>}
                  </div>
                );
              })}
              {modalTasks.length === 0 && <p className="text-center text-slate-400 py-4">Нет задач на этот день. Добавьте первую!</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}