export interface PrescribedMedication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
  simplifiedInstruction: string; // e.g., "Take 1 pill after breakfast"
}

export interface Prescription {
  id: string;
  doctorName: string;
  doctorSpecialty?: string;
  patientName?: string;
  date: string; // ISO date string
  medications: PrescribedMedication[];
  rawText: string;
  simplifiedSummary: string;
  photoUri?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionFormData {
  doctorName: string;
  date: string;
  medications: PrescribedMedication[];
  rawText: string;
  simplifiedSummary: string;
  photoUri?: string;
  notes?: string;
  doctorSpecialty?: string;
}

export function parsePrescriptionFromAI(raw: string): Partial<PrescriptionFormData> {
  const result: Partial<PrescriptionFormData> = {
    doctorName: '',
    date: '',
    medications: [],
    rawText: raw,
    simplifiedSummary: '',
  };

  const lines = raw.split('\n');
  const meds: PrescribedMedication[] = [];
  let currentMed: Partial<PrescribedMedication> | null = null;

  for (const line of lines) {
    const lower = line.toLowerCase();

    if (lower.includes('doctor:') || lower.includes('dr.') || lower.includes('physician:')) {
      result.doctorName = line.split(':').slice(1).join(':').trim() || line.trim();
    } else if (lower.includes('date:') || lower.includes('prescribed on:')) {
      result.date = line.split(':').slice(1).join(':').trim();
    } else if (lower.includes('specialty:') || lower.includes('specialization:')) {
      result.doctorSpecialty = line.split(':').slice(1).join(':').trim();
    } else if (lower.includes('medicine:') || lower.includes('drug:') || lower.includes('medication:') || lower.match(/^\d+\./)) {
      if (currentMed && currentMed.name) {
        meds.push({
          name: currentMed.name || '',
          dosage: currentMed.dosage || '',
          frequency: currentMed.frequency || '',
          duration: currentMed.duration || '',
          instructions: currentMed.instructions || '',
          simplifiedInstruction: currentMed.simplifiedInstruction || currentMed.instructions || '',
        });
      }
      currentMed = { name: line.replace(/^\d+\.\s*/, '').split(':').slice(1).join(':').trim() || line.trim() };
    } else if (currentMed) {
      if (lower.includes('dosage:') || lower.includes('dose:') || lower.includes('strength:')) {
        currentMed.dosage = line.split(':').slice(1).join(':').trim();
      } else if (lower.includes('frequency:') || lower.includes('take:') || lower.includes('times:')) {
        currentMed.frequency = line.split(':').slice(1).join(':').trim();
      } else if (lower.includes('duration:') || lower.includes('for:') || lower.includes('days:')) {
        currentMed.duration = line.split(':').slice(1).join(':').trim();
      } else if (lower.includes('instructions:') || lower.includes('plain english:') || lower.includes('simplified:')) {
        currentMed.simplifiedInstruction = line.split(':').slice(1).join(':').trim();
      }
    } else if (lower.includes('summary:') || lower.includes('plain english summary:')) {
      result.simplifiedSummary = line.split(':').slice(1).join(':').trim();
    }
  }

  if (currentMed && currentMed.name) {
    meds.push({
      name: currentMed.name || '',
      dosage: currentMed.dosage || '',
      frequency: currentMed.frequency || '',
      duration: currentMed.duration || '',
      instructions: currentMed.instructions || '',
      simplifiedInstruction: currentMed.simplifiedInstruction || currentMed.instructions || '',
    });
  }

  result.medications = meds;
  return result;
}
