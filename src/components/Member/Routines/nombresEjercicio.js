// Nombres en español de los datos del catálogo de ejercicios (viene en inglés).
const ES = {
  'body weight': 'Peso corporal', cable: 'Polea', 'leverage machine': 'Máquina', assisted: 'Con asistencia', 'medicine ball': 'Balón medicinal', 'stability ball': 'Pelota de estabilidad',
  band: 'Banda elástica', 'resistance band': 'Banda de resistencia', barbell: 'Barra', 'ez barbell': 'Barra Z', 'olympic barbell': 'Barra olímpica', 'trap bar': 'Barra hexagonal', rope: 'Cuerda', dumbbell: 'Mancuernas',
  'sled machine': 'Trineo', 'upper body ergometer': 'Ergómetro de brazos', kettlebell: 'Pesa rusa', weighted: 'Con lastre', 'bosu ball': 'Bosu', roller: 'Rodillo', 'wheel roller': 'Rueda abdominal', 'skierg machine': 'Máquina de esquí',
  hammer: 'Martillo', 'smith machine': 'Máquina Smith', 'stationary bike': 'Bicicleta fija', tire: 'Llanta', 'elliptical machine': 'Elíptica', 'stepmill machine': 'Escaladora',
  abs: 'Abdomen', quads: 'Cuádriceps', lats: 'Dorsales', calves: 'Pantorrillas', pectorals: 'Pecho', glutes: 'Glúteos', hamstrings: 'Isquiotibiales', adductors: 'Aductores', triceps: 'Tríceps', 'cardiovascular system': 'Corazón y resistencia',
  spine: 'Espalda baja', 'upper back': 'Espalda alta', biceps: 'Bíceps', delts: 'Hombros', forearms: 'Antebrazos', traps: 'Trapecios', 'serratus anterior': 'Serrato', abductors: 'Abductores', 'levator scapulae': 'Cuello',
  waist: 'Abdomen', 'upper legs': 'Piernas', back: 'Espalda', 'lower legs': 'Pantorrillas', chest: 'Pecho', 'upper arms': 'Brazos', cardio: 'Cardio', shoulders: 'Hombros', 'lower arms': 'Antebrazos', neck: 'Cuello',
};
export const nombreEjercicio = (dato, idioma = 'es') => {
  const s = String(dato || '');
  return (idioma !== 'en' && ES[s.toLowerCase()]) || s.charAt(0).toUpperCase() + s.slice(1);
};
