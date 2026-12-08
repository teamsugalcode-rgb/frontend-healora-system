'use client';

import { usePrefStore, type Lang } from '@/store/auth-store';

/**
 * English and Filipino interface text (NFR-4.4). Add a language by adding a column here.
 * Keys not translated fall back to English.
 */
const dict = {
  // navigation
  'nav.dashboard': { en: 'Dashboard', fil: 'Dashboard' },
  'nav.book': { en: 'Book appointment', fil: 'Magpa-schedule' },
  'nav.myAppointments': { en: 'My appointments', fil: 'Aking mga appointment' },
  'nav.prescriptions': { en: 'Prescriptions', fil: 'Mga reseta' },
  'nav.labResults': { en: 'Lab results', fil: 'Resulta ng lab' },
  'nav.profile': { en: 'My profile', fil: 'Aking profile' },
  'nav.notifications': { en: 'Notifications', fil: 'Mga abiso' },
  'nav.account': { en: 'Account & security', fil: 'Account at seguridad' },
  'nav.appointments': { en: 'Appointments', fil: 'Mga appointment' },
  'nav.queue': { en: 'Daily queue', fil: 'Pila ngayong araw' },
  'nav.patients': { en: 'Patients', fil: 'Mga pasyente' },
  'nav.schedules': { en: 'Schedules', fil: 'Mga iskedyul' },
  'nav.lab': { en: 'Laboratory', fil: 'Laboratoryo' },
  'nav.users': { en: 'Users', fil: 'Mga user' },
  'nav.labTests': { en: 'Lab test catalog', fil: 'Katalogo ng lab test' },
  'nav.reports': { en: 'Reports', fil: 'Mga ulat' },
  'nav.audit': { en: 'Audit log', fil: 'Audit log' },
  'nav.privacy': { en: 'Privacy requests', fil: 'Mga hiling sa privacy' },
  'nav.settings': { en: 'Clinic settings', fil: 'Settings ng klinika' },
  'nav.logout': { en: 'Log out', fil: 'Mag-log out' },

  // common
  'common.save': { en: 'Save', fil: 'I-save' },
  'common.cancel': { en: 'Cancel', fil: 'Kanselahin' },
  'common.back': { en: 'Back', fil: 'Bumalik' },
  'common.next': { en: 'Next', fil: 'Susunod' },
  'common.loading': { en: 'Loading…', fil: 'Naglo-load…' },
  'common.download': { en: 'Download PDF', fil: 'I-download ang PDF' },
  'common.view': { en: 'View', fil: 'Tingnan' },
  'common.none': { en: 'Nothing here yet.', fil: 'Wala pa rito.' },
  'common.language': { en: 'Filipino', fil: 'English' },

  // auth
  'auth.login': { en: 'Log in', fil: 'Mag-log in' },
  'auth.register': { en: 'Create account', fil: 'Gumawa ng account' },
  'auth.identifier': { en: 'Email or mobile number', fil: 'Email o mobile number' },
  'auth.password': { en: 'Password', fil: 'Password' },
  'auth.forgot': { en: 'Forgot password?', fil: 'Nakalimutan ang password?' },
  'auth.noAccount': { en: 'New to Healora?', fil: 'Bago sa Healora?' },
  'auth.haveAccount': { en: 'Already have an account?', fil: 'May account na?' },

  // patient portal
  'portal.welcome': { en: 'Hello', fil: 'Kumusta' },
  'portal.nextAppointment': { en: 'Your next appointment', fil: 'Ang susunod mong appointment' },
  'portal.noUpcoming': { en: 'You have no upcoming appointments.', fil: 'Wala kang paparating na appointment.' },
  'portal.activePrescriptions': { en: 'Active prescriptions', fil: 'Aktibong reseta' },
  'portal.newResults': { en: 'New lab results (30 days)', fil: 'Bagong resulta ng lab (30 araw)' },
  'portal.unread': { en: 'Unread notifications', fil: 'Hindi pa nababasang abiso' },
  'portal.upcoming': { en: 'Upcoming', fil: 'Paparating' },
  'portal.past': { en: 'Past', fil: 'Nakaraan' },
  'portal.reschedule': { en: 'Reschedule', fil: 'Ilipat ang schedule' },
  'portal.cancelAppt': { en: 'Cancel appointment', fil: 'Kanselahin ang appointment' },
  'portal.addToCalendar': { en: 'Add to calendar', fil: 'Idagdag sa kalendaryo' },

  // booking
  'book.title': { en: 'Book an appointment', fil: 'Magpa-schedule ng appointment' },
  'book.step1': { en: 'Choose a doctor', fil: 'Pumili ng doktor' },
  'book.step2': { en: 'Pick a date and time', fil: 'Pumili ng petsa at oras' },
  'book.step3': { en: 'Reason for visit', fil: 'Dahilan ng pagbisita' },
  'book.step4': { en: 'Review and confirm', fil: 'Suriin at kumpirmahin' },
  'book.search': { en: 'Search by name or specialty', fil: 'Maghanap ayon sa pangalan o espesyalidad' },
  'book.confirm': { en: 'Confirm booking', fil: 'Kumpirmahin ang booking' },
  'book.visitType': { en: 'Type of visit', fil: 'Uri ng pagbisita' },
  'book.NEW': { en: 'New consultation', fil: 'Bagong konsulta' },
  'book.FOLLOW_UP': { en: 'Follow-up', fil: 'Follow-up' },
  'book.LAB_REVIEW': { en: 'Lab / result review', fil: 'Pagsusuri ng resulta ng lab' },
  'book.noSlots': { en: 'No available times on this day.', fil: 'Walang bakanteng oras sa araw na ito.' },
} satisfies Record<string, Record<Lang, string>>;

export type TKey = keyof typeof dict;

export function translate(lang: Lang, key: TKey): string {
  return dict[key]?.[lang] ?? dict[key]?.en ?? key;
}

export function useT() {
  const lang = usePrefStore((s) => s.lang);
  return (key: TKey) => translate(lang, key);
}
