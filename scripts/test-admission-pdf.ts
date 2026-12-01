/**
 * Renders a fully filled fake application and a sparse old-style one to a scratch folder, so the
 * pages can be inspected by eye (pdftoppm -r 60) for overlaps.
 *   pnpm exec tsx scripts/test-admission-pdf.ts [outDir]
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { buildAdmissionPdf } from '../src/lib/admissionPdf'

const out = process.argv[2] ?? path.join(process.cwd(), 'tmp-admission-pdf')

const full = {
  studentName: 'Selamawit Bekele Tadesse',
  previousSchool: 'International Community School of Addis Ababa Preparatory Division',
  previousCurriculum: 'Cambridge Primary',
  currentGrade: 'Year 4',
  gradeApplyingTo: 'Year 5',
  preferredCampus: 'Cambridge Primary and Lower Secondary Campus (Vatican)',
  applicationDate: '2026-11-30',
  childFirstName: 'Selamawit',
  childMiddleName: 'Bekele',
  childLastName: 'Tadesse',
  gender: 'female',
  dateOfBirth: '2016-03-09',
  placeOfBirth: 'Ethiopia',
  nationality: 'Ethiopia',
  citizenship: 'United States',
  passportNumber: 'EP1234567',
  motherTongue: 'Amharic',
  secondLanguage: 'English',
  primaryContact: 'Mother',
  fatherSalutation: 'Dr',
  fatherFirstName: 'Bekele',
  fatherMiddleName: 'Tadesse',
  fatherLastName: 'Wolde-Gebriel',
  fatherNationality: 'Ethiopia',
  fatherOccupation: 'Consultant physician, cardiology',
  fatherIdType: 'passport',
  fatherPassport: 'EP7654321',
  fatherPassportExpiry: '2031-08-14',
  fatherNationalId: '1234 5678 9012',
  fatherMobile: '+2519 11 22 33 44',
  fatherBusinessPhone: '+2511 11 55 66 77',
  fatherEmergencyPhone: '+2519 55 66 77 88',
  fatherEmail: 'bekele@example.com',
  fatherWorkEmail: 'bekele.tadesse@hospital.example.org',
  motherSalutation: 'Mrs',
  motherFirstName: 'Hirut',
  motherMiddleName: 'Alemu',
  motherLastName: 'Mengistu',
  motherNationality: 'Ethiopia',
  motherOccupation: 'Architect',
  motherIdType: 'digital',
  motherNationalId: '9876 5432 1098',
  motherMobile: '+2519 99 88 77 66',
  motherEmail: 'hirut@example.com',
  hasSiblings: true,
  siblingDetails: 'Dawit Bekele (Year 2), Mekdes Bekele (Early Year 2, applying together)',
  isStaffChild: false,
  hasHealthConditions: true,
  needsTreatment: true,
  healthDetails: 'Mild asthma, uses a reliever inhaler before sport. '.repeat(6),
  hasLearningNeeds: false,
  hasDisability: false,
  hasAllergies: true,
  allergyDetails: 'Peanuts, shellfish and penicillin. Carries an adrenaline pen at all times; staff should know where it is kept. '.repeat(2),
  cat4Verbal: '112',
  cat4Quantitative: '108',
  cat4NonVerbal: '115',
  cat4Spatial: '110',
  mediaConsent: true,
  parentsSeparated: false,
  transportInterest: true,
  heardAbout: 'Personal Recommendation',
  declarationName: 'Hirut Alemu Mengistu',
  declarationAccepted: true,
  docIdNumbers: true,
  docPhotos: true,
  docImmunisation: true,
  docSenReports: true,
  docReportCard: true,
}

// Old-style row: only what the first version of the form collected, plus nulls.
const sparse = {
  studentName: 'Old Row',
  childFirstName: 'Old',
  childLastName: 'Row',
  gradeApplyingTo: 'Grade 3',
  fatherFirstName: 'Abebe',
  fatherMobile: '+2519 11 11 11 11',
  hasSiblings: false,
  declarationName: null,
  motherNationality: null,
}

await fs.mkdir(out, { recursive: true })
for (const [name, doc] of [['full', full], ['sparse', sparse]] as const) {
  const t = Date.now()
  const bytes = await buildAdmissionPdf(doc)
  assert.ok(bytes.length > 10_000, `${name} pdf too small`)
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), '%PDF-')
  await fs.writeFile(path.join(out, `${name}.pdf`), bytes)
  console.log(`${name}: ${bytes.length} bytes in ${Date.now() - t} ms -> ${path.join(out, `${name}.pdf`)}`)
}
