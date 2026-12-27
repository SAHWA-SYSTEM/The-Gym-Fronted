// Utilidades compartidas por TrainerRoutines.vue y TrainerPlanner.vue.
export const telUrl = (trainer) => `tel:${String(trainer?.phone || '').replace(/[^\d+]/g, '')}`;
