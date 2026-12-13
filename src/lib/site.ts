export const site = {
  name: "Jupiter Astrology Centre",
  tagline: "Aligning Your Stars, Guiding Your Journey.",
  astrologer: "Astrologer name to be added",
  instagramHandle: "janardhansharma",
  credentials: "Add verified experience and qualifications here.",
  phone: "+91 99896 62358",
  email: "janardhansharma0910@gmail.com",
  address: "Adarsh Nagar, Rajiv Swagruha Township, Gajularamaram, Hyderabad, Telangana 500055",
  hours: "Monday – Saturday · By appointment",
  whatsapp: "https://wa.me/919989662358",
  map: "https://maps.app.goo.gl/L4cfyomKVozP9fFj7",
  instagram: "https://www.instagram.com/janardhansharma0910/",
  facebook: "#",
};

export const services = [
  { id: "kundli", icon: "☉", title: "Birth Chart Analysis", subtitle: "Kundli reading", duration: "60 minutes", price: 1499, description: "Explore the themes and patterns in your birth chart with a personal, thoughtful reading." },
  { id: "horoscope", icon: "☽", title: "Horoscope Predictions", subtitle: "Your year ahead", duration: "45 minutes", price: 999, description: "A considered look at the astrological cycles shaping the months ahead." },
  { id: "career", icon: "♃", title: "Career & Business", subtitle: "Find your direction", duration: "60 minutes", price: 1799, description: "Reflect on professional strengths, timing and the possibilities in your chart." },
  { id: "marriage", icon: "♡", title: "Marriage & Compatibility", subtitle: "Understand your connection", duration: "60 minutes", price: 1999, description: "Explore relationship dynamics through a compassionate compatibility reading." },
  { id: "numerology", icon: "✳", title: "Numerology", subtitle: "The meaning in numbers", duration: "45 minutes", price: 999, description: "Discover the personal patterns suggested by your name and birth date." },
  { id: "vastu", icon: "⌂", title: "Vastu Consultation", subtitle: "Balance your space", duration: "60 minutes", price: 1499, description: "Practical, personalised guidance for the energy and flow of your space." },
  { id: "relationship", icon: "☯", title: "Relationship Guidance", subtitle: "Clarity with care", duration: "45 minutes", price: 1299, description: "A private session to explore relationship questions with empathy and perspective." },
  { id: "personal", icon: "✧", title: "Personal Consultation", subtitle: "A conversation centred on you", duration: "60 minutes", price: 1499, description: "Bring the questions on your mind to a one-to-one astrology consultation." },
];

export const formatPrice = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
