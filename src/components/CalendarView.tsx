import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Clock, User, Calendar as CalendarIcon, X } from 'lucide-react';

import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, parseISO, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { storage } from '../services/storage';

export default function CalendarView() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [appointments, setAppointments] = useState<any[]>([]);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAppointments = async () => {
      setLoading(true);
      try {
        const snap = await storage.list('appointments', undefined, 'date');
        setAppointments(snap);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchAppointments();
  }, []);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  const getAppointmentsForDay = (day: Date) => {
    return appointments.filter(app => {
      const appDate = parseISO(app.date);
      return isSameDay(appDate, day);
    });
  };

  return (
    <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl overflow-hidden flex flex-col h-full min-h-[600px]">
      <header className="px-8 py-6 bg-slate-900 text-white flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold capitalize">{format(currentMonth, 'MMMM yyyy', { locale: fr })}</h2>
          <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">Calendrier des consultations</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={prevMonth} className="p-2 hover:bg-white/10 rounded-xl transition-all"><ChevronLeft className="w-5 h-5" /></button>
          <button onClick={() => setCurrentMonth(new Date())} className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold transition-all">Aujourd'hui</button>
          <button onClick={nextMonth} className="p-2 hover:bg-white/10 rounded-xl transition-all"><ChevronRight className="w-5 h-5" /></button>
        </div>
      </header>

      <div className="grid grid-cols-7 border-b border-slate-100">
        {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((day) => (
          <div key={day} className="py-4 text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {day}
          </div>
        ))}
      </div>

      <div className="flex-1 grid grid-cols-7 bg-slate-50/50">
        {calendarDays.map((day, i) => {
          const dayAppointments = getAppointmentsForDay(day);
          const isCurrentMonth = isSameMonth(day, monthStart);
          
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: i * 0.01 }}
              onClick={() => setSelectedDay(day)}
              className={`min-h-[100px] p-2 border-r border-b border-slate-100 transition-all cursor-pointer group ${
                !isCurrentMonth ? 'bg-slate-50/30' : 'bg-white hover:bg-indigo-50/50'
              } ${isToday(day) ? 'ring-2 ring-inset ring-indigo-500/20' : ''}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-bold w-6 h-6 flex items-center justify-center rounded-lg ${
                  isToday(day) ? 'bg-indigo-600 text-white shadow-lg' : 
                  isCurrentMonth ? 'text-slate-900 group-hover:text-indigo-600' : 'text-slate-300'
                }`}>
                  {format(day, 'd')}
                </span>
                {dayAppointments.length > 0 && (
                  <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />
                )}
              </div>
              
              <div className="space-y-1">
                {dayAppointments.slice(0, 2).map((app, idx) => (
                  <div key={idx} className="text-[9px] font-bold p-1 bg-indigo-50 text-indigo-700 rounded-lg truncate border border-indigo-100/50">
                    {app.time} {app.patientName}
                  </div>
                ))}
                {dayAppointments.length > 2 && (
                  <div className="text-[9px] font-bold text-slate-400 pl-1 italic">
                    +{dayAppointments.length - 2} de plus
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Day Details Side Modal */}
      <AnimatePresence>
        {selectedDay && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            className="fixed inset-y-0 right-0 w-full max-w-sm bg-white shadow-2xl z-[60] border-l border-slate-100 flex flex-col"
          >
            <div className="p-8 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{format(selectedDay, 'EEEE d MMMM', { locale: fr })}</h3>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">Programme du jour</p>
              </div>
              <button onClick={() => setSelectedDay(null)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {getAppointmentsForDay(selectedDay).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-300 italic">
                  <CalendarIcon className="w-12 h-12 mb-4 opacity-20" />
                   Aucun rendez-vous
                </div>
              ) : (
                getAppointmentsForDay(selectedDay)
                  .sort((a,b) => a.time.localeCompare(b.time))
                  .map((app) => (
                  <div key={app.id} className="p-5 rounded-2xl border border-slate-100 bg-slate-50 relative group overflow-hidden">
                     <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500" />
                     <div className="flex items-center gap-3 mb-2">
                        <Clock className="w-4 h-4 text-indigo-500" />
                        <span className="text-sm font-black text-slate-900">{app.time}</span>
                     </div>
                     <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <User className="w-3 h-3 text-slate-400" />
                          <p className="font-bold text-slate-800">{app.patientName}</p>
                        </div>
                        <p className="text-xs text-slate-500 font-medium italic pl-5">Dr. {app.doctorName}</p>
                     </div>
                     <div className="mt-3 flex gap-2">
                        <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase ${
                          app.status === 'Planifié' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {app.status}
                        </span>
                     </div>
                  </div>
                ))
              )}
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50">
               <p className="text-[10px] font-bold text-slate-400 text-center uppercase tracking-[0.2em]">Total: {getAppointmentsForDay(selectedDay).length} RDV</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
