{activeView === "calendar" && (() => {
  // Состояние календаря через замыкание — чтобы не плодить useState
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  // Все задачи с датами создания
  const allTasks = tasks;

  // Загружаем задачи для календаря (включая выполненные)
  useEffect(() => {
    const loadAll = async () => {
      const { data } = await supabase.from("tasks").select("*");
      if (data) setTasks(data);
    };
    loadAll();
  }, []);

  // Формируем сетку дней
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7; // Понедельник = 0
  const daysInMonth = lastDay.getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  // Группировка задач по дням
  const tasksByDay: Record<string, Task[]> = {};
  allTasks.forEach(t => {
    const d = new Date(t.created_at || new Date());
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (!tasksByDay[key]) tasksByDay[key] = [];
    tasksByDay[key].push(t);
  });

  const monthName = format(new Date(year, month, 1), "LLLL yyyy", { locale: ru });
  const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear(year - 1); }
    else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear(year + 1); }
    else setMonth(month + 1);
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* Навигация по месяцам */}
      <div className="flex items-center justify-between mb-6 bg-slate-900/50 border border-purple-500/20 rounded-2xl p-4 backdrop-blur-sm">
        <button onClick={prevMonth} className="px-4 py-2 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/30 transition-all">←</button>
        <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400 capitalize">{monthName}</h2>
        <button onClick={nextMonth} className="px-4 py-2 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/30 transition-all">→</button>
      </div>

      {/* Сетка дней недели */}
      <div className="grid grid-cols-7 gap-2 mb-2">
        {weekdays.map(w => (
          <div key={w} className="text-center text-sm font-semibold text-purple-300 uppercase py-2">{w}</div>
        ))}
      </div>

      {/* Сетка дней месяца */}
      <div className="grid grid-cols-7 gap-2">
        {cells.map((day, idx) => {
          if (day === null) return <div key={idx} className="aspect-square rounded-xl bg-slate-900/20 border border-transparent" />;
          const key = `${year}-${month}-${day}`;
          const dayTasks = tasksByDay[key] || [];
          const isToday = day === now.getDate() && month === now.getMonth() && year === now.getFullYear();
          const isSelected = selectedDay === key;

          return (
            <button
              key={idx}
              onClick={() => setSelectedDay(isSelected ? null : key)}
              className={`aspect-square rounded-xl p-2 flex flex-col items-center justify-start transition-all border ${
                isSelected
                  ? "bg-purple-600/40 border-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.3)]"
                  : isToday
                  ? "bg-blue-600/30 border-blue-400/50"
                  : "bg-slate-900/40 border-purple-500/10 hover:border-purple-500/40"
              }`}
            >
              <span className={`text-sm font-semibold ${isToday ? "text-blue-300" : "text-slate-300"}`}>{day}</span>
              {dayTasks.length > 0 && (
                <div className="mt-2 flex flex-col gap-1 w-full">
                  {dayTasks.slice(0, 3).map(t => (
                    <div
                      key={t.id}
                      className={`text-[10px] truncate px-1.5 py-0.5 rounded ${
                        t.is_completed
                          ? "bg-emerald-500/20 text-emerald-300 line-through"
                          : t.priority?.includes("высокий")
                          ? "bg-red-500/20 text-red-300"
                          : "bg-purple-500/20 text-purple-200"
                      }`}
                    >
                      {t.task_name}
                    </div>
                  ))}
                  {dayTasks.length > 3 && (
                    <div className="text-[10px] text-slate-400 text-center">+{dayTasks.length - 3}</div>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Детали выбранного дня */}
      {selectedDay && (
        <div className="mt-6 bg-slate-900/50 border border-purple-500/20 rounded-2xl p-6 backdrop-blur-sm">
          <h3 className="text-lg font-bold text-purple-200 mb-4">
            Задачи на {format(new Date(selectedDay.split("-").map(Number)[0], Number(selectedDay.split("-")[1]), Number(selectedDay.split("-")[2])), "d MMMM yyyy", { locale: ru }}
          </h3>
          <div className="space-y-2">
            {(tasksByDay[selectedDay] || []).map(t => (
              <div key={t.id} className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/50 border border-purple-500/10">
                <div className={`w-2 h-2 rounded-full ${t.is_completed ? "bg-emerald-400" : "bg-purple-400"}`} />
                <div className="flex-1">
                  <div className={`font-medium ${t.is_completed ? "line-through text-slate-400" : "text-white"}`}>{t.task_name}</div>
                  <div className="text-xs text-slate-400">{t.category} · {t.author}</div>
                </div>
              </div>
            ))}
            {(!tasksByDay[selectedDay] || tasksByDay[selectedDay].length === 0) && (
              <p className="text-slate-400 text-sm">Нет задач на этот день</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
})()}