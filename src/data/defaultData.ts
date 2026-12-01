import { NotificationItem, ServiceCategory, ServiceItem, SiteConfig } from '../types';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_digital_seva_1796090411844.jpg';
export const BRAND_EMBLEM_IMAGE = '/assets/aistudio/file_000000008870820a8e2058169a666192_37033afb.png';

export const JK_DISTRICTS: string[] = [
  'Jammu',
  'Samba',
  'Kathua',
  'Udhampur',
  'Reasi',
  'Rajouri',
  'Poonch',
  'Doda',
  'Ramban',
  'Kishtwar',
  'Srinagar',
  'Anantnag',
  'Baramulla',
  'Budgam',
  'Pulwama',
  'Kupwara',
  'Shopian',
  'Kulgam',
  'Ganderbal',
  'Bandipora',
  'Other District',
];

export interface CategoryMeta {
  id: ServiceCategory;
  nameEn: string;
  nameHi: string;
  subtitleEn: string;
  subtitleHi: string;
  image?: string;
}

export const CATEGORY_META: CategoryMeta[] = [
  {
    id: 'govt_jobs',
    nameEn: 'Government Job Services',
    nameHi: 'सरकारी नौकरी सेवाएं',
    subtitleEn: 'JKSSB, SSC, Railway, Army, Police, GDS forms, Admit Cards & Results',
    subtitleHi: 'JKSSB, SSC, रेलवे, आर्मी, पुलिस, GDS फॉर्म, एडमिट कार्ड व परिणाम',
    image: '/src/assets/images/cat_govt_jobs_1796090412526.jpg',
  },
  {
    id: 'education',
    nameEn: 'Education Services',
    nameHi: 'शिक्षा एवं छात्र सेवाएं',
    subtitleEn: 'Jammu University, IGNOU, NIOS, PMSSS, Admissions & Exam Forms',
    subtitleHi: 'जम्मू यूनिवर्सिटी, IGNOU, NIOS, PMSSS, एडमिशन व परीक्षा फॉर्म',
    image: '/src/assets/images/cat_education_seva_1796090414409.jpg',
  },
  {
    id: 'certificates',
    nameEn: 'Certificate Services',
    nameHi: 'प्रमाण पत्र सेवाएं',
    subtitleEn: 'Domicile, Income, Category, Caste, EWS, RBA & Residence Certificates',
    subtitleHi: 'डोमिसाइल, आय, श्रेणी, जाति, EWS, RBA व निवास प्रमाण पत्र',
    image: '/src/assets/images/cat_certificates_digital_1796090413367.jpg',
  },
  {
    id: 'digital_govt',
    nameEn: 'Digital Government Services',
    nameHi: 'डिजिटल सरकारी सेवाएं',
    subtitleEn: 'PAN Card, Aadhaar assistance, e-Shram, Udyam, Ayushman & CSC Seva',
    subtitleHi: 'पैन कार्ड, आधार सहायता, ई-श्रम, उद्यम, आयुष्मान गोल्डन कार्ड व CSC सेवा',
    image: '/src/assets/images/cat_certificates_digital_1796090413367.jpg',
  },
  {
    id: 'farmer',
    nameEn: 'Farmer Services',
    nameHi: 'किसान सेवाएं',
    subtitleEn: 'JK AgriStack Farmer Registry, Farmer ID, PM-KISAN & PMFBY',
    subtitleHi: 'JK एग्रीस्टैक किसान रजिस्ट्री, फार्मर आईडी, PM-KISAN व PMFBY',
    image: '/src/assets/images/cat_farmer_kisan_1796090414152.jpg',
  },
  {
    id: 'other',
    nameEn: 'Other Services',
    nameHi: 'अन्य साइबर कैफे सेवाएं',
    subtitleEn: 'Printing, Photocopy, Passport Photos, Lamination & Digital Docs',
    subtitleHi: 'प्रिंटिंग, फोटोकॉपी, पासपोर्ट फोटो, लेमिनेशन व डिजिटल दस्तावेज',
  },
];

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'DOGRA DIGITAL SERVICES',
  poweredByOne: 'DOGRA STUDENTS HELPING CYBER CAFE',
  poweredByTwo: 'DOGRA DIGITAL SEVA',
  ownerName: 'Sanjay Dogra',
  whatsappNumber: '+91 7051784483',
  phoneNumber: '+91 7051784483',
  email: 'dograsanjay945@gmail.com',
  heroTitleEn: 'Welcome to Dogra Digital Services',
  heroTitleHi: 'डोगरा डिजिटल सर्विसेज में आपका स्वागत है',
  heroSubtitleEn:
    'Trusted online citizen, student, farmer, and government form assistance powered by Dogra Students Helping Cyber Cafe and Dogra Digital Seva.',
  heroSubtitleHi:
    'डोगरा स्टूडेंट्स हेल्पिंग साइबर कैफे और डोगरा डिजिटल सेवा द्वारा संचालित विश्वसनीय सरकारी फॉर्म, छात्र, प्रमाण पत्र और किसान डिजिटल सेवाएं।',
  officeAddressEn: 'Jammu & Kashmir, India (Contact via WhatsApp or Call for exact centre pin)',
  officeAddressHi: 'जम्मू और कश्मीर, भारत (सटीक केंद्र पते के लिए व्हाट्सएप या कॉल करें)',
  officeHoursEn: 'Mon – Sat: 9:00 AM – 7:00 PM',
  officeHoursHi: 'सोमवार – शनिवार: सुबह 9:00 – शाम 7:00 बजे',
  googleMapsUrl: 'https://maps.google.com/?q=Jammu+Jammu+and+Kashmir',
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  whatsappChannelUrl: '',
  privacyPolicyEn:
    'Dogra Digital Services collects your name, mobile number, district, optional address, application number, and any uploaded document strictly to assist with your requested digital or cyber cafe service. Your contact details are never sold or shared with third-party advertisers. You may contact Sanjay Dogra at +91 7051784483 or dograsanjay945@gmail.com to update or remove your enquiry records.',
  privacyPolicyHi:
    'डोगरा डिजिटल सर्विसेज आपका नाम, मोबाइल नंबर, जिला, पता, आवेदन संख्या और अपलोड किए गए दस्तावेज केवल आपकी चुनी गई सेवा में सहायता करने के लिए एकत्र करती है। आपका डेटा किसी तीसरे पक्ष को नहीं बेचा जाता है। किसी भी रिकॉर्ड को हटाने या अपडेट करने के लिए +91 7051784483 या dograsanjay945@gmail.com पर संपर्क करें।',
  termsEn:
    'Dogra Digital Services (Dogra Students Helping Cyber Cafe & Dogra Digital Seva) provides guided online form submission, documentation, and citizen service assistance. Official eligibility, government portal fees, deadlines, and approvals remain governed strictly by the respective government department, university, or authority. Customers are requested to verify all entered details and official receipts before final submission.',
  termsHi:
    'डोगरा डिजिटल सर्विसेज (डोगरा स्टूडेंट्स हेल्पिंग साइबर कैफे एवं डोगरा डिजिटल सेवा) ऑनलाइन फॉर्म भरने, दस्तावेजीकरण और डिजिटल सेवा सहायता प्रदान करती है। पात्रता, सरकारी शुल्क, अंतिम तिथि और स्वीकृति संबंधित विभाग या विश्वविद्यालय के आधिकारिक नियमों के अधीन रहती है।',
};

interface SeedSpec {
  id: string;
  category: ServiceCategory;
  nameEn: string;
  nameHi: string;
  officialUrl: string;
  featured?: boolean;
  descEn?: string;
  descHi?: string;
}

const SERVICE_SPECS: SeedSpec[] = [
  // 1. Government Job Services
  {
    id: 'jkssb-online-forms',
    category: 'govt_jobs',
    nameEn: 'JKSSB Online Forms',
    nameHi: 'JKSSB ऑनलाइन फॉर्म',
    officialUrl: 'https://jkssb.nic.in',
    featured: true,
  },
  {
    id: 'ssc-online-forms',
    category: 'govt_jobs',
    nameEn: 'SSC Online Forms',
    nameHi: 'SSC ऑनलाइन फॉर्म',
    officialUrl: 'https://ssc.gov.in',
    featured: true,
  },
  {
    id: 'railway-recruitment',
    category: 'govt_jobs',
    nameEn: 'Railway Recruitment',
    nameHi: 'रेलवे भर्ती आवेदन',
    officialUrl: 'https://indianrailways.gov.in',
  },
  {
    id: 'army-recruitment',
    category: 'govt_jobs',
    nameEn: 'Army Recruitment',
    nameHi: 'आर्मी भर्ती (अग्निवीर/रैली)',
    officialUrl: 'https://joinindianarmy.nic.in',
  },
  {
    id: 'police-recruitment',
    category: 'govt_jobs',
    nameEn: 'Police Recruitment',
    nameHi: 'पुलिस भर्ती आवेदन',
    officialUrl: 'https://jkpolice.gov.in',
  },
  {
    id: 'gds-recruitment',
    category: 'govt_jobs',
    nameEn: 'GDS Recruitment',
    nameHi: 'ग्रामीण डाक सेवक (GDS) भर्ती',
    officialUrl: 'https://indiapostgdsonline.gov.in',
  },
  {
    id: 'admit-cards',
    category: 'govt_jobs',
    nameEn: 'Admit Cards',
    nameHi: 'प्रवेश पत्र (Admit Cards)',
    officialUrl: '',
  },
  {
    id: 'results',
    category: 'govt_jobs',
    nameEn: 'Results',
    nameHi: 'परीक्षा परिणाम (Results)',
    officialUrl: '',
  },
  {
    id: 'answer-keys',
    category: 'govt_jobs',
    nameEn: 'Answer Keys',
    nameHi: 'उत्तर कुंजी (Answer Keys)',
    officialUrl: '',
  },
  {
    id: 'recruitment-notifications',
    category: 'govt_jobs',
    nameEn: 'Recruitment Notifications',
    nameHi: 'भर्ती सूचनाएं',
    officialUrl: '',
  },

  // 2. Education Services
  {
    id: 'jammu-university',
    category: 'education',
    nameEn: 'Jammu University',
    nameHi: 'जम्मू विश्वविद्यालय सेवाएं',
    officialUrl: 'https://www.jammuuniversity.ac.in',
    featured: true,
  },
  {
    id: 'ignou',
    category: 'education',
    nameEn: 'IGNOU',
    nameHi: 'इग्नू (IGNOU) फॉर्म व सहायता',
    officialUrl: 'https://www.ignou.ac.in',
    featured: true,
  },
  {
    id: 'nios',
    category: 'education',
    nameEn: 'NIOS',
    nameHi: 'एनआईओएस (NIOS) प्रवेश व परीक्षा',
    officialUrl: 'https://www.nios.ac.in',
  },
  {
    id: 'pmsss-scholarship',
    category: 'education',
    nameEn: 'PMSSS Scholarship',
    nameHi: 'PMSSS छात्रवृत्ति आवेदन',
    officialUrl: 'https://www.aicte-india.org',
  },
  {
    id: 'college-admission',
    category: 'education',
    nameEn: 'College Admission',
    nameHi: 'कॉलेज एडमिशन फॉर्म',
    officialUrl: '',
  },
  {
    id: 'examination-forms',
    category: 'education',
    nameEn: 'Examination Forms',
    nameHi: 'परीक्षा फॉर्म (Exam Forms)',
    officialUrl: '',
  },
  {
    id: 're-evaluation-forms',
    category: 'education',
    nameEn: 'Re-evaluation Forms',
    nameHi: 'पुनर्मूल्यांकन फॉर्म',
    officialUrl: '',
  },
  {
    id: 'migration-certificates',
    category: 'education',
    nameEn: 'Migration Certificates',
    nameHi: 'माइग्रेशन प्रमाण पत्र',
    officialUrl: '',
  },
  {
    id: 'student-registration',
    category: 'education',
    nameEn: 'Student Registration',
    nameHi: 'छात्र पंजीकरण (Student Registration)',
    officialUrl: '',
  },

  // 3. Certificate Services
  {
    id: 'domicile-certificate',
    category: 'certificates',
    nameEn: 'Domicile Certificate',
    nameHi: 'डोमिसाइल (निवास) प्रमाण पत्र',
    officialUrl: 'https://jansugam.jk.gov.in',
    featured: true,
  },
  {
    id: 'income-certificate',
    category: 'certificates',
    nameEn: 'Income Certificate',
    nameHi: 'आय प्रमाण पत्र (Income Certificate)',
    officialUrl: 'https://jansugam.jk.gov.in',
  },
  {
    id: 'category-certificate',
    category: 'certificates',
    nameEn: 'Category Certificate',
    nameHi: 'श्रेणी प्रमाण पत्र (Category Certificate)',
    officialUrl: 'https://jansugam.jk.gov.in',
  },
  {
    id: 'caste-certificate',
    category: 'certificates',
    nameEn: 'Caste Certificate',
    nameHi: 'जाति प्रमाण पत्र (Caste Certificate)',
    officialUrl: 'https://jansugam.jk.gov.in',
  },
  {
    id: 'ews-certificate',
    category: 'certificates',
    nameEn: 'EWS Certificate',
    nameHi: 'EWS प्रमाण पत्र',
    officialUrl: 'https://jansugam.jk.gov.in',
  },
  {
    id: 'rba-certificate',
    category: 'certificates',
    nameEn: 'RBA Certificate',
    nameHi: 'RBA प्रमाण पत्र',
    officialUrl: 'https://jansugam.jk.gov.in',
  },
  {
    id: 'residence-certificate',
    category: 'certificates',
    nameEn: 'Residence Certificate',
    nameHi: 'निवास प्रमाण पत्र (Residence)',
    officialUrl: 'https://jansugam.jk.gov.in',
  },
  {
    id: 'unmarried-certificate',
    category: 'certificates',
    nameEn: 'Unmarried Certificate',
    nameHi: 'अविवाहित प्रमाण पत्र',
    officialUrl: 'https://jansugam.jk.gov.in',
  },
  {
    id: 'religion-certificate',
    category: 'certificates',
    nameEn: 'Religion Certificate',
    nameHi: 'धर्म प्रमाण पत्र (Religion Certificate)',
    officialUrl: 'https://jansugam.jk.gov.in',
  },

  // 4. Digital Government Services
  {
    id: 'pan-card',
    category: 'digital_govt',
    nameEn: 'PAN Card',
    nameHi: 'पैन कार्ड (नया / सुधार)',
    officialUrl: 'https://www.onlineservices.nsdl.com',
    featured: true,
  },
  {
    id: 'aadhaar-assistance',
    category: 'digital_govt',
    nameEn: 'Aadhaar-related Assistance',
    nameHi: 'आधार संबंधी सहायता',
    officialUrl: 'https://myaadhaar.uidai.gov.in',
  },
  {
    id: 'e-shram-card',
    category: 'digital_govt',
    nameEn: 'e-Shram Card',
    nameHi: 'ई-श्रम कार्ड',
    officialUrl: 'https://eshram.gov.in',
  },
  {
    id: 'udyam-registration',
    category: 'digital_govt',
    nameEn: 'Udyam Registration',
    nameHi: 'उद्यम (MSME) पंजीकरण',
    officialUrl: 'https://udyamregistration.gov.in',
  },
  {
    id: 'ayushman-golden-card',
    category: 'digital_govt',
    nameEn: 'Ayushman Golden Card',
    nameHi: 'आयुष्मान गोल्डन कार्ड',
    officialUrl: 'https://beneficiary.nha.gov.in',
    featured: true,
  },
  {
    id: 'pm-kisan-ekyc',
    category: 'digital_govt',
    nameEn: 'PM-KISAN eKYC',
    nameHi: 'PM-KISAN ई-केवाईसी',
    officialUrl: 'https://pmkisan.gov.in',
  },
  {
    id: 'csc-services',
    category: 'digital_govt',
    nameEn: 'CSC Services',
    nameHi: 'कॉमन सर्विस सेंटर (CSC) सेवाएं',
    officialUrl: 'https://digitalseva.csc.gov.in',
  },
  {
    id: 'digipay-services',
    category: 'digital_govt',
    nameEn: 'DigiPay Services',
    nameHi: 'डिजीपे (DigiPay) सेवाएं',
    officialUrl: 'https://digitalseva.csc.gov.in',
  },

  // 5. Farmer Services
  {
    id: 'jk-agristack-farmer-registry',
    category: 'farmer',
    nameEn: 'JK AgriStack Farmer Registry',
    nameHi: 'JK एग्रीस्टैक किसान रजिस्ट्री',
    officialUrl: 'https://jkfr.agristack.gov.in',
    featured: true,
  },
  {
    id: 'farmer-id-assistance',
    category: 'farmer',
    nameEn: 'Farmer ID Assistance',
    nameHi: 'किसान आईडी (Farmer ID) सहायता',
    officialUrl: 'https://jkfr.agristack.gov.in',
  },
  {
    id: 'pm-kisan',
    category: 'farmer',
    nameEn: 'PM-KISAN',
    nameHi: 'पीएम-किसान सम्मान निधि',
    officialUrl: 'https://pmkisan.gov.in',
  },
  {
    id: 'pmfby',
    category: 'farmer',
    nameEn: 'PMFBY',
    nameHi: 'प्रधानमंत्री फसल बीमा योजना (PMFBY)',
    officialUrl: 'https://pmfby.gov.in',
  },
  {
    id: 'agriculture-scheme-info',
    category: 'farmer',
    nameEn: 'Agriculture Scheme Information',
    nameHi: 'कृषि योजना जानकारी',
    officialUrl: 'https://agricoop.gov.in',
  },
  {
    id: 'kisan-khidmat-ghar-info',
    category: 'farmer',
    nameEn: 'Kisan Khidmat Ghar Information',
    nameHi: 'किसान खिदमत घर जानकारी',
    officialUrl: '',
  },

  // 6. Other Services
  {
    id: 'online-applications',
    category: 'other',
    nameEn: 'Online Applications',
    nameHi: 'ऑनलाइन आवेदन सहायता',
    officialUrl: '',
  },
  {
    id: 'document-printing',
    category: 'other',
    nameEn: 'Document Printing',
    nameHi: 'दस्तावेज प्रिंटिंग',
    officialUrl: '',
  },
  {
    id: 'photocopy',
    category: 'other',
    nameEn: 'Photocopy',
    nameHi: 'फोटोकॉपी (Photocopy)',
    officialUrl: '',
  },
  {
    id: 'passport-size-photos',
    category: 'other',
    nameEn: 'Passport Size Photos',
    nameHi: 'पासपोर्ट साइज फोटो',
    officialUrl: '',
  },
  {
    id: 'lamination',
    category: 'other',
    nameEn: 'Lamination',
    nameHi: 'दस्तावेज लेमिनेशन',
    officialUrl: '',
  },
  {
    id: 'online-payments-assistance',
    category: 'other',
    nameEn: 'Online Payments Assistance',
    nameHi: 'ऑनलाइन भुगतान / चालान सहायता',
    officialUrl: '',
  },
  {
    id: 'digital-documentation',
    category: 'other',
    nameEn: 'Digital Documentation',
    nameHi: 'डिजिटल स्कैनिंग व PDF दस्तावेज',
    officialUrl: '',
  },
];

export const DEFAULT_SERVICES: ServiceItem[] = SERVICE_SPECS.map((spec, index) => ({
  id: spec.id,
  category: spec.category,
  nameEn: spec.nameEn,
  nameHi: spec.nameHi,
  descriptionEn:
    spec.descEn ||
    `End-to-end form assistance, document scanning, verification, and status guidance for ${spec.nameEn} at Dogra Digital Services.`,
  descriptionHi:
    spec.descHi ||
    `डोगरा डिजिटल सर्विसेज पर ${spec.nameHi} के लिए ऑनलाइन आवेदन, दस्तावेज स्कैनिंग, सत्यापन और मार्गदर्शन सेवा।`,
  eligibilityEn:
    'Eligibility depends on the latest official department or portal notification. Contact our desk or verify on the official website before submission.',
  eligibilityHi:
    'पात्रता संबंधित विभाग या पोर्टल की नवीनतम आधिकारिक अधिसूचना के अनुसार लागू होती है। आवेदन से पहले आधिकारिक पोर्टल या हमारे केंद्र पर पुष्टि करें।',
  requiredDocumentsEn:
    'Required documents vary by official notification and applicant category. Submit your request or message us on WhatsApp to confirm the exact checklist for your case.',
  requiredDocumentsHi:
    'आवश्यक दस्तावेज आधिकारिक अधिसूचना और आवेदक की श्रेणी के अनुसार भिन्न होते हैं। सटीक सूची की पुष्टि के लिए आवेदन करें या व्हाट्सएप पर संपर्क करें।',
  applicationProcessEn:
    '1. Click Apply Now and submit your name, mobile number, and service details.\n2. Share or verify supporting documents with Sanjay Dogra via WhatsApp or at the cyber cafe.\n3. Review your form preview carefully before final portal submission and receive your receipt/tracking ID.',
  applicationProcessHi:
    '1. आवेदन करें बटन दबाकर अपना नाम, मोबाइल नंबर और सेवा विवरण भरें।\n2. व्हाट्सएप या केंद्र पर आवश्यक दस्तावेजों का सत्यापन कराएं।\n3. अंतिम सबमिशन से पहले फॉर्म की जांच करें और अपनी रसीद/ट्रैकिंग आईडी प्राप्त करें।',
  importantInstructionsEn:
    'Do not share OTPs with anyone unverified. Always review spelling, date of birth, and category details before final submission. Fees and deadlines follow official portal rules.',
  importantInstructionsHi:
    'किसी भी अनजान व्यक्ति के साथ OTP साझा न करें। अंतिम सबमिशन से पहले नाम, जन्मतिथि और श्रेणी विवरण की सावधानीपूर्वक जांच करें।',
  officialUrl: spec.officialUrl,
  isActive: true,
  isFeatured: Boolean(spec.featured),
  sortOrder: index + 1,
}));

export const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'welcome-desk-notice',
    titleEn: 'Online Service Requests & WhatsApp Support Open',
    titleHi: 'ऑनलाइन सेवा अनुरोध एवं व्हाट्सएप सहायता चालू है',
    bodyEn:
      'Submit any job, university, certificate, or farmer service request online and connect directly with Sanjay Dogra (+91 7051784483) on WhatsApp.',
    bodyHi:
      'कोई भी सरकारी नौकरी, विश्वविद्यालय, प्रमाण पत्र या किसान सेवा अनुरोध ऑनलाइन दर्ज करें और सीधे संजय डोगरा (+91 7051784483) से व्हाट्सएप पर जुड़ें।',
    kind: 'notification',
    linkUrl: '',
    isActive: true,
  },
  {
    id: 'agristack-farmer-update',
    titleEn: 'JK AgriStack Farmer Registry & PM-KISAN eKYC Assistance',
    titleHi: 'JK एग्रीस्टैक किसान रजिस्ट्री एवं PM-KISAN ई-केवाईसी सहायता',
    bodyEn:
      'Farmers can visit or apply online for Farmer ID registration and eKYC guidance. Official portal details are verified prior to submission.',
    bodyHi:
      'किसान भाई अपनी फार्मर आईडी रजिस्ट्री और ई-केवाईसी सहायता के लिए ऑनलाइन अनुरोध दर्ज कर सकते हैं।',
    kind: 'update',
    linkUrl: 'https://jkfr.agristack.gov.in',
    isActive: true,
  },
  {
    id: 'students-cyber-cafe-update',
    titleEn: 'Jammu University, IGNOU, NIOS & Recruitment Form Desk',
    titleHi: 'जम्मू यूनिवर्सिटी, IGNOU, NIOS और भर्ती फॉर्म सहायता डेस्क',
    bodyEn:
      'Dedicated student assistance for admissions, exam forms, re-evaluation, migration, JKSSB, SSC, and scholarship applications.',
    bodyHi:
      'प्रवेश, परीक्षा फॉर्म, पुनर्मूल्यांकन, माइग्रेशन, JKSSB, SSC और छात्रवृत्ति आवेदनों के लिए विशेष छात्र सहायता।',
    kind: 'update',
    linkUrl: 'https://www.jammuuniversity.ac.in',
    isActive: true,
  },
];
