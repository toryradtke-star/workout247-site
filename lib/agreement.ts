import { money } from './format'

/**
 * The membership agreement people sign on /join, and the copy emailed to
 * them and the gym. One source for both, so they can't differ.
 *
 * Taken from the gym's paper contract, with the parts Minnesota law no
 * longer allows replaced: the two rights notices are the exact wording
 * Minn. Stat. 325G.25 requires (14-point bold), and notice can be given at
 * any time in any of the ways 325G.24 lists. Don't edit those two notices.
 *
 * Bump AGREEMENT_VERSION whenever the wording changes.
 */
export const AGREEMENT_VERSION = '2026-12-30'

export type AgreementTerms = {
  gym: string
  gymAddress: string
  gymPhone: string
  noticeEmail: string
  planLabel: string
  months: number
  /** YYYY-MM-DD */
  startDate: string
  monthlyCents: number
  joiningFeeCents: number
  taxed: boolean
}

export type AgreementBlock = {
  heading?: string
  /** Set in 14-point bold, as the statute requires. */
  notice?: boolean
  paragraphs: string[]
}

export const NOTICE_ADDRESS = 'Workout 24/7, 4 Townhouse Rd, Morris, MN 56267'

export function usDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${Number(m)}/${Number(d)}/${y}`
}

/** The date the first term ends, as YYYY-MM-DD. */
export function termEnd(startDate: string, months: number): string {
  const [y, m, d] = startDate.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)))
    .toISOString()
    .slice(0, 10)
}

export function agreementBlocks(t: AgreementTerms): AgreementBlock[] {
  const tax = t.taxed ? ' plus sales tax' : ''
  const monthly = `${money(t.monthlyCents / 100)}${tax}`
  return [
    {
      heading: 'Contract Membership Agreement',
      paragraphs: [
        `The undersigned (called "member") wishes to pay for the use of the facilities of the Workout 24/7 in ${t.gym}, ${t.gymAddress}.`,
        `Membership: ${t.planLabel}. The member agrees to pay a one-time joining fee of ${money(t.joiningFeeCents / 100)}${tax}, and ${monthly} each month by automatic charge to the member's card or bank account.`,
      ],
    },
    {
      heading: `Length of this contract: ${t.months} months`,
      notice: true,
      paragraphs: [
        `The first term runs from ${usDate(t.startDate)} to ${usDate(termEnd(t.startDate, t.months))}.`,
      ],
    },
    {
      heading: 'Automatic renewal',
      paragraphs: [
        `When a term ends, this contract renews automatically for another ${t.months} months, and ${monthly} keeps being charged each month unless Workout 24/7 tells the member in writing about a different rate before the new term starts. This continues until the member gives notice. Notice can be given at any time. The membership then ends at the end of the term the member is in, and monthly payments continue until that date.`,
        'Workout 24/7 will consider ending a membership before its term is up if the member has moved more than 60 miles away (with proof of the move) or a medical disability prevents the member from taking part (with a medical excuse form).',
      ],
    },
    {
      heading: "MEMBERS' RIGHT TO CANCEL",
      notice: true,
      paragraphs: [
        'If you wish to cancel this contract, you may cancel in-person, over the telephone, by delivering or mailing a written notice to the club, via email or an online message through the club\'s website, through the "termination election" provided on the club\'s website (if applicable) and as described in Minnesota Statutes, section 325G.60, or in any other manner or medium by which you initially accepted membership to the club. The notice must be provided to the club before midnight of the third business day after you sign this contract. If you cancel, the club will return, within ten days of the date on which you give notice of cancellation, any payments you have made.',
      ],
    },
    {
      heading: "MEMBERS' RIGHT TO UNILATERAL TERMINATION",
      notice: true,
      paragraphs: [
        'You may unilaterally terminate this contract in your exclusive discretion at any time. If you terminate, your membership will terminate at the end of the membership term in which you provided the club with notice of termination. If your membership is at-will without a defined membership term, then your membership will terminate immediately, unless you indicate a future effective date of termination. If you wish to terminate this contract, you may terminate in-person, over the telephone, by delivering or mailing a written notice to the club, via email or an online message through the club\'s website, through the "termination election" provided on the club\'s website (if applicable) and as described in Minnesota Statutes, section 325G.60, or in any other manner or medium by which you initially accepted membership to the club. The club may not impose a termination fee or any other liability on you for termination.',
      ],
    },
    {
      heading: 'NOTICE INFORMATION',
      notice: true,
      paragraphs: [
        'If you wish to provide notice of cancellation or notice of termination to the club:',
        `In-person or by mail, the applicable address is: ${NOTICE_ADDRESS};`,
        `Over the telephone, the applicable telephone number is: ${t.gymPhone};`,
        `Via email, the applicable email address is: ${t.noticeEmail};`,
        "On the club's website, the applicable website address is: https://workout247fitness.com/cancel.",
      ],
    },
    {
      heading: 'Rules and regulations',
      paragraphs: [
        'Member agrees to keep and abide by all rules and regulations in force for the use of the equipment and facilities.',
        'Suitable clothing must be worn in the exercise area, including gym shoes.',
        'Swearing and vulgarity will not be tolerated. Absolutely no tobacco in the gym. Persons indulging in drugs or alcohol use will not be tolerated in the gym at any time. Unnecessary abuse of equipment will not be tolerated.',
        "Repeated failure to comply with these rules will result in the individual's dismissal and membership fees will be forfeited.",
      ],
    },
    {
      heading: 'Health and risk',
      paragraphs: [
        "Member acknowledges that the Workout 24/7 has neither made claims as to medical results nor suggested medical treatment to him/her. Member further represents that he/she is physically able to undertake any and all physical exercises and activities provided by the Workout 24/7. It is expressly agreed that all exercises and use of all facilities shall be undertaken by member at member's sole risk and the Workout 24/7 shall not be liable for any claims, demands, injuries, damages, actions, or cause of action whatsoever, to person or property, arising out of or connected with the use of any of the services or facilities of the Workout 24/7, or the premises where the same are located, including those arising from the act of active or passive negligence on the part of the Workout 24/7, its servants, agents, or employees and member does hereby expressly forever release and discharge the Workout 24/7 from all such claims, demands, injuries, damages, actions or causes of the action.",
        "Member also understands that no representations have been made of any kind regarding one's ability to gain or lose weight or alter his/her health.",
        'Member recognizes that the workout center is unsupervised at all times and therefore the workout center recommends that members use caution when using the workout center at all times. Member understands that he/she assumes the risk of using the workout center at any hour of the day.',
      ],
    },
    {
      heading: 'Transfers, refunds and access',
      paragraphs: [
        'This membership is non-transferable to another person and non-negotiable. Except as stated in the rights to cancel and terminate above, it is non-refundable.',
        "Each of the agreements and representations of Member is a material inducement for the Workout 24/7 to enter into this agreement, and the Workout 24/7 may terminate this agreement and this membership if any of the Member's agreements are not fulfilled or Member's representations are not correct. The use of any equipment, facility or service of the Workout 24/7 may be curtailed or denied whenever the instructor in his/her discretion believes such use might be detrimental to the Member's health or well-being.",
        'Each member will receive an access card to enter the facility. Single memberships receive one card. Family memberships receive two cards. There is a fee for any additional cards needed. Giving an access card to any other third party is strictly prohibited and will cause immediate termination of this contract and forfeiture of the entire purchase price.',
        'Member also recognizes that this is an adult only private facility. There are no children under 16 years of age allowed in the workout center.',
      ],
    },
  ]
}
