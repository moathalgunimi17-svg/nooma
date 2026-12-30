/**
 * Policy drafts. "known" holds only what is verified (Nooma's own Instagram
 * statements, or facts about how this website is built). "needs" lists what
 * Nooma must supply — it renders as a visible checklist, never as invented policy.
 */
import { site } from '~/config/site';
import { formatPrice } from '~/lib/format';
import type { L10n } from './types';

export interface PolicySection {
  title: L10n;
  items?: L10n[];
  text?: L10n;
}

export interface PolicyDoc {
  key: 'shipping' | 'returns' | 'privacy';
  /** Opening paragraph, before the sections. */
  intro?: L10n;
  /** Headed sections, once Nooma supplies the full text of a policy. */
  sections?: PolicySection[];
  known: L10n[];
  /** Closing lines, after everything else. */
  outro?: L10n[];
  needs: L10n[];
}

/** What happens to the details typed at checkout depends on whether the admin database is connected. */
const orderDataNotes: L10n[] = site.backend
  ? [
      { ar: 'عند الضغط على «تأكيد الطلب» تُحفظ القطع وبيانات التوصيل في نظام الطلبات الخاص بنُومة (قاعدة بيانات Supabase) برقم طلب، ولا يطّلع عليها إلا فريق نُومة لتجهيز طلبك والتواصل معك.', en: 'When you tap “Confirm order”, the items and your delivery details are saved with an order number in Nooma’s order system (a Supabase database), seen only by the Nooma team to prepare your order and contact you.' },
      { ar: 'تُحفظ بيانات التوصيل أيضًا في متصفحك خلال الزيارة فقط حتى لا تكتبيها مرة أخرى، وتُمسح عند إغلاق الصفحة.', en: 'Your delivery details are also kept in your browser for this visit only, so you don’t have to type them again, and are cleared when you close the tab.' },
    ]
  : [
      { ar: 'لا يرسل الموقع بيانات التوصيل إلى أي خادم. تُحفظ مؤقتًا في متصفحك خلال الزيارة فقط حتى لا تكتبيها مرة أخرى، وتُمسح عند إغلاق الصفحة.', en: 'The website sends your delivery details to no server. They are kept in your browser for this visit only, so you don’t have to type them again, and are cleared when you close the tab.' },
    ];

const fee = site.commerce.delivery.omanFee;

export const policies: Record<PolicyDoc['key'], PolicyDoc> = {
  shipping: {
    key: 'shipping',
    known: [
      { ar: `التوصيل داخل عُمان: ${formatPrice(fee, 'ar')}`, en: `Delivery inside Oman: ${formatPrice(fee, 'en')}` },
      { ar: 'التوصيل خارج عُمان: نوصل لجميع دول العالم، ورسوم التوصيل تُحسب حسب وزن الطلب والدولة، ونؤكدها معك مع مدة التوصيل عبر الواتساب قبل الشحن.', en: 'Delivery outside Oman: we deliver worldwide. The delivery fee is based on the weight of your order and the destination country, and we confirm it with you on WhatsApp, with the delivery time, before shipping.' },
      { ar: 'عند إرسال الطلب تختارين «داخل عُمان» أو «خارج عُمان». داخل عُمان تُضاف رسوم التوصيل إلى إجمالي رسالة الطلب.', en: 'When you send your order you choose “Inside Oman” or “Outside Oman”. Inside Oman, the delivery fee is added to the total in the order message.' },
    ],
    needs: [
      { ar: 'مدة تجهيز الطلب ومدة التوصيل المتوقعة', en: 'Order preparation time and expected delivery times' },
      { ar: 'شركات الشحن المستخدمة وإمكانية تتبّع الشحنة', en: 'Carriers used and whether tracking is available' },
    ],
  },
  returns: {
    key: 'returns',
    // Text supplied by Nooma (2026-12-08).
    intro: { ar: 'حرصًا منا على جودة منتجاتنا ورضا عملائنا، يرجى الاطلاع على سياسة الاستبدال والاسترجاع التالية:', en: 'To protect the quality of our products and your satisfaction, please read our exchange and return policy below:' },
    sections: [
      {
        title: { ar: '1. الاستبدال', en: '1. Exchanges' },
        items: [
          { ar: 'يمكن استبدال المنتجات خلال 14 يومًا من تاريخ الاستلام.', en: 'Products can be exchanged within 14 days of delivery.' },
          { ar: 'يخضع الاستبدال لتوفر المنتج أو القياس المطلوب.', en: 'Exchanges depend on the requested product or size being available.' },
          { ar: 'يتحمل العميل رسوم التوصيل المترتبة على الاستبدال الاختياري.', en: 'The customer pays the delivery fees for an optional exchange.' },
        ],
      },
      {
        title: { ar: '2. الاسترجاع', en: '2. Returns' },
        items: [
          { ar: 'لا يُقبل الاسترجاع بسبب تغيير الرغبة أو عدم مناسبة القياس الذي اختاره العميل.', en: 'Returns are not accepted for a change of mind or because the size the customer chose does not fit.' },
          { ar: 'يُقبل الاسترجاع خلال 15 يومًا من تاريخ الاستلام في حال وجود عيب مصنعي أو عدم مطابقة المنتج للمواصفات أو الطلب.', en: 'Returns are accepted within 15 days of delivery if the product has a manufacturing defect or does not match its description or the order.' },
          { ar: 'تتحمل نُومة جميع تكاليف الشحن المترتبة على الاسترجاع في هذه الحالات.', en: 'In these cases Nooma pays all the shipping costs of the return.' },
        ],
      },
      {
        title: { ar: '3. شروط الاستبدال الاختياري', en: '3. Conditions for an optional exchange' },
        items: [
          { ar: 'أن يكون المنتج بحالته الأصلية دون استخدام أو غسل.', en: 'The product is in its original condition, unworn and unwashed.' },
          { ar: 'الاحتفاظ بالبطاقات والتغليف الأصلي.', en: 'The tags and original packaging are kept.' },
          { ar: 'تقديم فاتورة الشراء أو رقم الطلب.', en: 'The purchase invoice or order number is provided.' },
          { ar: 'إعادة الأطقم بجميع قطعها وملحقاتها.', en: 'Sets are returned with all their pieces and accessories.' },
        ],
      },
      {
        title: { ar: '4. التخفيضات والعروض', en: '4. Sales and offers' },
        text: { ar: 'تخضع المنتجات المخفضة والعروض الخاصة لشروط العرض المعلنة قبل الشراء، مع الاحتفاظ بحق الاسترجاع في حال وجود عيب أو عدم مطابقة المنتج.', en: 'Discounted products and special offers follow the terms announced before purchase, while the right to a return is kept if the product is defective or does not match.' },
      },
      {
        title: { ar: '5. استرداد المبالغ', en: '5. Refunds' },
        text: { ar: 'تتم معالجة المبالغ المستردة خلال \u20665–10\u2069 أيام عمل بعد استلام المنتج والتحقق من الحالة، باستخدام وسيلة الدفع الأصلية.', en: 'Refunds are processed within 5–10 working days after we receive the product and check its condition, using the original payment method.' },
      },
      {
        title: { ar: '6. تقديم الطلب', en: '6. Making a request' },
        text: { ar: 'يرجى التواصل مع خدمة العملاء عبر قنوات التواصل الرسمية.', en: 'Please contact customer service through our official contact channels.' },
      },
    ],
    known: [],
    outro: [
      { ar: 'تخضع هذه السياسة لأحكام قانون حماية المستهلك في سلطنة عُمان، ولا تنتقص من أي حقوق مقررة للمستهلك قانونًا.', en: 'This policy is subject to the Consumer Protection Law of the Sultanate of Oman and does not reduce any rights the law gives consumers.' },
      { ar: 'شكرًا لثقتكم واختياركم نُومة.', en: 'Thank you for your trust and for choosing Nooma.' },
    ],
    needs: [],
  },
  privacy: {
    key: 'privacy',
    known: [
      { ar: 'لا يحتاج الموقع إلى حساب أو تسجيل دخول.', en: 'The website needs no account or sign-in.' },
      { ar: 'محتويات الحقيبة تُحفظ في متصفحك على جهازك فقط (التخزين المحلي) إلى أن ترسلي طلبك.', en: 'Your bag is stored only in your browser on your device (local storage) until you send your order.' },
      { ar: 'لا يستخدم الموقع إعلانات ولا ملفات تعريف ارتباط (كوكيز) للتتبّع. نستخدم إحصاءات Cloudflare Web Analytics لمعرفة عدد الزيارات والصفحات الأكثر زيارة بشكل إجمالي، وهي لا تستخدم كوكيز ولا تحدد هوية الزائرة.', en: 'The website uses no advertising and no tracking cookies. We use Cloudflare Web Analytics to see overall visit counts and the most visited pages; it uses no cookies and does not identify visitors.' },
      { ar: 'عند الضغط على الواتساب أو البريد أو إنستغرام تنتقلين إلى تلك الخدمة، وتطبق سياساتها. رسالة الطلب تحتوي على القطع التي اخترتِها وبيانات التوصيل التي تكتبينها (الاسم والهاتف والبريد والمنطقة والعنوان)، وترسلينها أنتِ من الواتساب لديك إلى نُومة.', en: 'When you tap WhatsApp, email or Instagram you move to that service and its policies apply. The order message contains the items you chose and the delivery details you type (name, phone, email, area and address), and you send it yourself from your WhatsApp to Nooma.' },
      ...orderDataNotes,
      { ar: 'نموذج التواصل لا يرسل بياناتك إلى خادم؛ بل يفتح تطبيق البريد لديك.', en: 'The contact form sends nothing to a server; it opens your own email app.' },
    ],
    needs: [
      { ar: 'الاسم القانوني للنشاط التجاري وبيانات التواصل لطلبات الخصوصية', en: 'The business’s legal name and a contact for privacy requests' },
      { ar: 'مدة الاحتفاظ ببيانات الطلبات (في نظام الطلبات وفي الواتساب)', en: 'How long order details are kept (in the order system and on WhatsApp)' },
      { ar: 'مراجعة قانونية للنص النهائي', en: 'Legal review of the final text' },
    ],
  },
};
