/**
 * Required-answer rules for the admission application. Plain module (no 'use client') so the
 * browser form AND the `submitApplication` server action run the exact same checks: the action is
 * a public endpoint and must not trust the browser, and two copies of the rules would drift.
 *
 * `checkApplication` takes the flat string answers (what the form posts) and returns
 * `{ fieldKey: message }`. `STEP_OF` tells the form which wizard step a key lives on.
 */

export const YEAR_LEVELS = [
  'Not yet in school',
  'Early Year 1',
  'Early Year 2',
  'Year 1',
  'Year 2',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
  'Year 7',
  'Year 8',
  'Year 9',
] as const

export const DOCUMENT_CHECKS = [
  ['docIdNumbers', 'Parent / guardian Digital ID or passport numbers'],
  ['docPhotos', 'Two passport-size photographs (bring these with you to campus)'],
  ['docImmunisation', 'Immunisation record'],
  ['docSenReports', 'Special Educational Needs (SEN) reports, if applicable'],
  ['docReportCard', 'Previous report card (if your child has been at school before)'],
] as const

export const ID_TYPES = [
  ['digital', 'Digital ID / Ethiopian ID number (Fayda)'],
  ['passport', 'Passport number'],
] as const

const YES_NO = [
  'hasSiblings',
  'isStaffChild',
  'hasHealthConditions',
  'needsTreatment',
  'hasLearningNeeds',
  'hasDisability',
  'hasAllergies',
  'mediaConsent',
  'parentsSeparated',
  'transportInterest',
] as const

/** Wizard step (0 Application, 1 Student, 2 Father, 3 Mother, 4 Wellbeing, 5 Finish) per field. */
export const stepOf = (key: string): number => {
  if (['previousSchool', 'currentGrade', 'gradeApplyingTo'].includes(key)) return 0
  if (key.startsWith('child') || ['gender', 'dateOfBirth', 'placeOfBirth', 'nationality', 'citizenship', 'motherTongue', 'primaryContact'].includes(key)) return 1
  if (key.startsWith('father')) return 2
  if (key.startsWith('mother')) return 3
  if (['hasSiblings', 'siblingDetails', 'isStaffChild', 'hasHealthConditions', 'needsTreatment', 'healthDetails', 'hasLearningNeeds', 'hasDisability', 'learningNeedsDetails', 'hasAllergies', 'allergyDetails'].includes(key)) return 4
  return 5
}

export function checkApplication(v: (k: string) => string): Record<string, string> {
  const e: Record<string, string> = {}
  const need = (key: string, label: string) => {
    if (!v(key).trim()) e[key] = `Please add ${label}.`
  }
  const pick = (key: string, label: string) => {
    if (!v(key).trim()) e[key] = `Please choose ${label}.`
  }

  need('previousSchool', 'your child’s previous school (write "None" if your child has not been to school)')
  if (!(YEAR_LEVELS as readonly string[]).includes(v('currentGrade'))) e.currentGrade = 'Please choose your child’s current year level.'
  pick('gradeApplyingTo', 'the year group you are applying for')

  need('childFirstName', 'your child’s first name')
  need('childLastName', 'your child’s last name')
  need('dateOfBirth', 'your child’s date of birth')
  if (!['Male', 'Female', 'male', 'female'].includes(v('gender'))) e.gender = 'Please choose your child’s gender.'
  pick('placeOfBirth', 'your child’s country of birth')
  pick('nationality', 'your child’s nationality')
  pick('citizenship', 'your child’s citizenship')
  need('motherTongue', 'your child’s mother tongue or first language')
  if (!['Father', 'Mother'].includes(v('primaryContact'))) e.primaryContact = 'Please choose who we should contact first.'

  for (const p of ['father', 'mother']) {
    need(`${p}FirstName`, 'a first name')
    need(`${p}LastName`, 'a last name')
    pick(`${p}Nationality`, 'a nationality')
    need(`${p}Occupation`, 'an occupation')
    const t = v(`${p}IdType`)
    if (t !== 'digital' && t !== 'passport') e[`${p}IdType`] = 'Please choose Digital ID or passport.'
    else if (t === 'digital') need(`${p}NationalId`, 'the Digital ID / Ethiopian ID number')
    else {
      need(`${p}Passport`, 'the passport number')
      need(`${p}PassportExpiry`, 'the passport expiry date')
    }
  }

  for (const k of YES_NO) if (!['Yes', 'No'].includes(v(k))) e[k] = 'Please answer Yes or No.'
  if (v('hasSiblings') === 'Yes') need('siblingDetails', 'the sibling names and year groups')
  if (v('hasHealthConditions') === 'Yes' || v('needsTreatment') === 'Yes') need('healthDetails', 'the health details')
  if (v('hasLearningNeeds') === 'Yes' || v('hasDisability') === 'Yes') need('learningNeedsDetails', 'the details')
  if (v('hasAllergies') === 'Yes') need('allergyDetails', 'the allergy details')

  pick('heardAbout', 'how you heard about the school')
  for (const [k, label] of DOCUMENT_CHECKS) if (v(k) !== 'Yes') e[k] = `Please confirm: ${label}.`
  need('declarationName', 'your full name as a signature')
  if (v('declarationAccepted') !== 'Yes') e.declarationAccepted = 'Please confirm the declaration before submitting.'

  return e
}
