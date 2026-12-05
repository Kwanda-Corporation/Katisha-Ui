import TopNav from '../../components/website/TopNav';
import SiteFooter from '../../components/website/SiteFooter';
import SEO from '../../components/seo/SEO';

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: '1. Acceptance of These Terms',
    body: [
      'By creating an account, booking a ticket, or using the Katisha website, mobile app, or related services, you agree to these Terms of Use.',
      'If you do not agree with these terms, please do not use the service.',
    ],
  },
  {
    title: '2. Accounts',
    body: [
      'You are responsible for keeping your login details confidential and for all activity that happens under your account.',
      'You must provide accurate information when you register and keep it up to date so tickets and journey alerts reach the right person.',
    ],
  },
  {
    title: '3. Bookings and Payments',
    body: [
      'Katisha helps you search for and book seats on bus services operated by independent transport agencies. The journey itself is provided by the operating agency.',
      'Prices, seat availability, departure times, and payment methods are shown at checkout. A booking is confirmed only after payment has been received and a ticket has been issued.',
      'Mobile money and card payments are processed by our payment partners. Katisha does not store full card numbers.',
    ],
  },
  {
    title: '4. Changes, Cancellations and Refunds',
    body: [
      'Changes, cancellations, and refunds are governed by the policy of the agency operating your trip and by the fare rules shown when you book.',
      'Where a refund is due, it is returned through the same payment channel used for the original payment. Processing times depend on the payment provider.',
    ],
  },
  {
    title: '5. Acceptable Use',
    body: [
      'Do not misuse the service, attempt to access accounts or systems you are not authorised to use, or interfere with the normal operation of the platform.',
      'Do not submit false bookings, fraudulent payment details, or content that is unlawful or misleading.',
    ],
  },
  {
    title: '6. Service Availability',
    body: [
      'We work to keep Katisha available and accurate, but the service is provided on an "as is" basis. We do not guarantee uninterrupted access or that every route, schedule, or price will always be available.',
    ],
  },
  {
    title: '7. Limitation of Liability',
    body: [
      'To the extent permitted by law, Katisha is not liable for indirect or consequential losses arising from your use of the service, or for the acts and omissions of transport agencies operating your journey.',
    ],
  },
  {
    title: '8. Changes to These Terms',
    body: [
      'We may update these terms from time to time. The latest version will always be available on this page, and continued use of the service means you accept the updated terms.',
    ],
  },
  {
    title: '9. Contact Us',
    body: [
      'Questions about these terms? Reach us at support@katisha.today.',
    ],
  },
];

export default function TermsOfUse() {
  return (
    <div className="min-h-screen" style={{ background: '#f8fafc' }}>
      <SEO
        title="Terms of Use"
        description="The terms that apply when you use Katisha to search, book, and manage bus tickets."
        canonical="/terms"
      />
      <TopNav />
      <main className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Terms of Use</h1>
        <p className="text-sm text-slate-500 mb-8">Last updated: December 5, 2026</p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mb-6">
            <h2 className="text-lg font-semibold text-slate-800 mb-2">{s.title}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="text-sm text-slate-600 leading-relaxed mb-2">{p}</p>
            ))}
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
