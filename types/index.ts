export type Role = 'PATIENT' | 'DOCTOR' | 'RECEPTIONIST' | 'NURSE' | 'LAB_STAFF' | 'ADMIN';
export type Sex = 'MALE' | 'FEMALE';
export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type AppointmentType = 'NEW' | 'FOLLOW_UP' | 'LAB_REVIEW';
export type PrescriptionStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type LabOrderStatus = 'ORDERED' | 'SPECIMEN_COLLECTED' | 'IN_PROGRESS' | 'RESULTED' | 'RELEASED' | 'CANCELLED';
export type HealthItemType = 'ALLERGY' | 'CONDITION' | 'MEDICATION';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface Profile {
  id: string;
  role: Role;
  email: string;
  mobile: string;
  firstName: string;
  lastName: string;
  patientId: string | null;
  patientCode: string | null;
  doctorId: string | null;
  specialty: string | null;
  twoFactorEnabled: boolean;
  twoFactorRequired: boolean;
  notifyEmail: boolean;
  notifySms: boolean;
  sessionTimeoutMinutes: number;
}

export interface PersonName {
  firstName: string;
  lastName: string;
}

export interface DoctorSummary {
  id: string;
  specialty: string;
  bio?: string | null;
  consultationFee?: string | number | null;
  licenseNumber?: string;
  user: PersonName;
  schedules?: { dayOfWeek: number; startTime: string; endTime: string }[];
}

export interface PatientSummary {
  id: string;
  patientCode: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  birthDate: string;
  sex: Sex;
  mobile: string;
  email?: string | null;
  userId?: string | null;
  isActive?: boolean;
}

export interface HealthItem {
  id: string;
  type: HealthItemType;
  name: string;
  details: string | null;
  verifiedAt: string | null;
  verifiedBy?: PersonName | null;
  createdAt: string;
}

export interface Patient extends PatientSummary {
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  consentGivenAt: string | null;
  consentWithdrawnAt: string | null;
  healthItems: HealthItem[];
  user?: { id: string; status: string; email: string; mobile: string } | null;
}

export interface Appointment {
  id: string;
  referenceNo: string;
  startAt: string;
  endAt: string;
  reason: string;
  type: AppointmentType;
  status: AppointmentStatus;
  source: string;
  queueNumber: number | null;
  checkedInAt: string | null;
  cancelReason: string | null;
  patient: PatientSummary;
  doctor: { id: string; specialty: string; user: PersonName };
  visit?: { id: string; status: string; _count?: { vitals: number } } | null;
  canChange?: boolean;
  cancellationCutoffHours?: number;
}

export interface Slot {
  time: string;
  startAt: string;
  endAt: string;
  available: boolean;
}

export interface DayAvailability {
  date: string;
  dayOfWeek: number;
  working: boolean;
  blocked: boolean;
  blockedReason?: string | null;
  slots: Slot[];
}

export interface Vitals {
  id: string;
  bpSystolic: number | null;
  bpDiastolic: number | null;
  temperatureC: number | null;
  pulseRate: number | null;
  respiratoryRate: number | null;
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
  notes: string | null;
  recordedAt: string;
  recordedBy?: PersonName & { role: Role };
}

export interface PrescriptionItem {
  id?: string;
  genericName: string;
  brandName?: string | null;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions?: string | null;
}

export interface Prescription {
  id: string;
  referenceCode: string;
  status: PrescriptionStatus;
  notes: string | null;
  isControlled: boolean;
  statusReason: string | null;
  issuedAt: string;
  items: PrescriptionItem[];
  patient: PatientSummary & { address?: string | null };
  doctor: {
    id?: string;
    specialty: string;
    licenseNumber?: string;
    ptrNumber?: string | null;
    s2Number?: string | null;
    signatureData?: string | null;
    user: PersonName;
  };
  clinic?: ClinicProfile;
  downloadAllowed?: boolean;
}

export interface LabParameter {
  id?: string;
  name: string;
  unit?: string | null;
  refLow?: number | null;
  refHigh?: number | null;
  refText?: string | null;
  sortOrder?: number;
}

export interface LabTest {
  id: string;
  code: string;
  name: string;
  category: string | null;
  specimenType: string | null;
  isSensitive: boolean;
  autoRelease: boolean;
  isActive: boolean;
  parameters: LabParameter[];
}

export interface LabValue {
  id: string;
  parameterName: string;
  value: string;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  refText: string | null;
  isAbnormal: boolean;
  flag: string | null;
}

export interface LabOrder {
  id: string;
  orderNo: string;
  status: LabOrderStatus;
  clinicalNotes: string | null;
  remarks: string | null;
  interpretation: string | null;
  inClinicOnly: boolean;
  createdAt: string;
  specimenCollectedAt: string | null;
  resultedAt: string | null;
  releasedAt: string | null;
  hasFile: boolean;
  fileName: string | null;
  labTest: LabTest;
  patient: PatientSummary;
  doctor: { id: string; specialty: string; licenseNumber: string; user: PersonName };
  values: LabValue[];
  resultedBy?: PersonName | null;
  releasedBy?: PersonName | null;
}

export interface Visit {
  id: string;
  status: 'OPEN' | 'FINALIZED';
  chiefComplaint: string | null;
  notes: string | null;
  diagnosis: string | null;
  treatmentPlan: string | null;
  internalNotes?: string | null;
  finalizedAt: string | null;
  createdAt: string;
  patient: Patient;
  doctor: { id: string; specialty: string; licenseNumber: string; signatureData?: string | null; user: PersonName };
  appointment: { id: string; referenceNo: string; startAt: string; reason: string; type: AppointmentType; queueNumber: number | null; status: AppointmentStatus } | null;
  vitals: Vitals[];
  amendments: { id: string; field: string; previousValue: string | null; newValue: string | null; reason: string; createdAt: string; author: PersonName }[];
  prescriptions: Prescription[];
  labOrders: (Omit<LabOrder, 'patient' | 'doctor' | 'labTest'> & { labTest: { id: string; code: string; name: string } })[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface ClinicProfile {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
}

export interface ClinicSettings {
  clinic: ClinicProfile;
  booking: { autoConfirm: boolean; cancellationCutoffHours: number; noShowThreshold: number; maxDaysAhead: number };
  reminders: { hoursBefore: number[] };
  prescriptions: { restrictControlledDownload: boolean };
}
