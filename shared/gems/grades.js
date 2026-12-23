// A gem's grade, 1 to 3: the area's level decides which one drops (drops.js).
export const GRADES = ['I', 'II', 'III'];

// Only grade I is in play for now: every gem dropped, sold or traded for is one. Better gems already held keep working.
// Set it to 3 to bring the others back.
export const GRADE_CAP = 1;

export const liveGrades = () => [1, 2, 3].slice(0, GRADE_CAP);

export const clampGrade = grade => Math.max(1, Math.min(GRADES.length, grade | 0));
