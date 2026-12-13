"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Clock3, Compass, Instagram, Menu, MessageCircle, Moon, Sparkles, Star, Sun, X } from "lucide-react";
import { formatPrice, services, site } from "@/lib/site";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, callback: (event: { error?: { description?: string } }) => void) => void;
    };
  }
}

const nav = [{ label: "Home", href: "#home" }, { label: "About", href: "#about" }, { label: "Services", href: "#services" }, { label: "Testimonials", href: "#testimonials" }, { label: "Contact", href: "#contact" }];
const blankForm = { fullName: "", email: "", phone: "+91 ", dateOfBirth: "", timeOfBirth: "", placeOfBirth: "", gender: "", serviceId: "", preferredDate: "", preferredTime: "", questions: "", method: "Online" };

function whatsappBookingUrl(form: typeof blankForm, service: (typeof services)[number], reference: string, paymentId: string) {
  const details = [
    "Hello, my consultation payment is complete and I would like to confirm my booking.",
    `Booking reference: ${reference}`,
    `Razorpay payment ID: ${paymentId}`,
    `Full name: ${form.fullName}`,
    `Email: ${form.email}`,
    `Mobile: ${form.phone}`,
    `Date of birth: ${form.dateOfBirth}`,
    `Time of birth: ${form.timeOfBirth}`,
    `Place of birth: ${form.placeOfBirth}`,
    ...(form.gender ? [`Gender: ${form.gender}`] : []),
    `Consultation: ${service.title}`,
    `Amount paid: ${formatPrice(service.price)}`,
    `Preferred date: ${form.preferredDate}`,
    `Preferred time: ${form.preferredTime}`,
    `Consultation method: ${form.method}`,
    ...(form.questions ? [`Questions or concerns: ${form.questions}`] : []),
  ];
  return `${site.whatsapp}?text=${encodeURIComponent(details.join("\n"))}`;
}

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(services[0]);
  const [form, setForm] = useState(blankForm);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("");
  const [contactBusy, setContactBusy] = useState(false);
  const [contactStatus, setContactStatus] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewStatus, setReviewStatus] = useState("");
  const [reviewRating, setReviewRating] = useState("5");
  const [publishedReviews, setPublishedReviews] = useState<Array<{ display_name: string; rating: number; review_text: string }>>([]);
  const minDate = new Date().toISOString().slice(0, 10);
  const activeService = services.find(item => item.id === form.serviceId) || selectedService;

  useEffect(() => {
    fetch("/api/reviews").then(response => response.ok ? response.json() : { reviews: [] }).then(result => setPublishedReviews(result.reviews || [])).catch(() => setPublishedReviews([]));
  }, []);

  function chooseService(id: string) {
    const service = services.find(item => item.id === id);
    if (!service) return;
    setSelectedService(service);
    setForm(current => ({ ...current, serviceId: service.id }));
  }

  async function submitBooking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBookingBusy(true); setPaymentStatus("");
    const submittedForm = { ...form, serviceId: form.serviceId || selectedService.id };
    const service = services.find(item => item.id === submittedForm.serviceId) || selectedService;
    try {
      const response = await fetch("/api/bookings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(submittedForm) });
      const order = await response.json();
      if (!response.ok) throw new Error(order.error || "Could not create your payment order.");
      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Razorpay Checkout could not load. Please try again."));
          document.body.appendChild(script);
        });
      }
      if (!window.Razorpay) throw new Error("Razorpay Checkout is unavailable.");
      const checkout = new window.Razorpay({
        key: order.key,
        amount: order.amount * 100,
        currency: order.currency,
        name: site.name,
        description: service.title,
        order_id: order.orderId,
        prefill: { name: submittedForm.fullName, email: submittedForm.email, contact: submittedForm.phone },
        notes: { reference: order.reference },
        theme: { color: "#d5b36a" },
        handler: async (payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setPaymentStatus("Confirming your payment securely…");
          try {
            const verifiedResponse = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference: order.reference, ...payment }) });
            const verification = await verifiedResponse.json();
            if (!verifiedResponse.ok || !verification.verified) throw new Error(verification.error || "Payment is not confirmed yet.");
            window.location.assign(whatsappBookingUrl(submittedForm, service, order.reference, payment.razorpay_payment_id));
          } catch (error) {
            setPaymentStatus(`${error instanceof Error ? error.message : "Payment verification failed."} Keep reference ${order.reference} and contact us for help.`);
            setBookingBusy(false);
          }
        },
        modal: { ondismiss: () => { setPaymentStatus(`Checkout was closed. Payment is not confirmed. Keep reference ${order.reference} if you need help.`); setBookingBusy(false); } },
      });
      checkout.on("payment.failed", failure => { setPaymentStatus(`Payment failed${failure.error?.description ? `: ${failure.error.description}` : ". You can try again"}. Keep reference ${order.reference}.`); setBookingBusy(false); });
      checkout.open();
      setBookingBusy(false);
    } catch (error) {
      setPaymentStatus(error instanceof Error ? error.message : "Could not start payment. Please try again.");
      setBookingBusy(false);
    }
  }

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setReviewBusy(true); setReviewStatus("");
    const target = event.currentTarget;
    const data = new FormData(target);
    try {
      const response = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ displayName: data.get("displayName"), rating: Number(reviewRating), review: data.get("review"), bookingReference: data.get("bookingReference") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again.");
      setReviewStatus("Thank you for sharing your feedback. It will be reviewed before appearing here.");
      target.reset(); setReviewRating("5");
    } catch (error) { setReviewStatus(error instanceof Error ? error.message : "We could not save your review."); }
    finally { setReviewBusy(false); }
  }

  async function submitContact(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setContactBusy(true); setContactStatus("");
    const target = event.currentTarget; const data = new FormData(target);
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: data.get("name"), email: data.get("email"), message: data.get("message") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again.");
      setContactStatus(result.notificationConfigured ? "Thank you. Your message has been sent." : "Thanks — the form is ready, but email notifications are not configured yet. Please use the contact details shown here."); target.reset();
    } catch (error) { setContactStatus(error instanceof Error ? error.message : "Please try again shortly."); }
    finally { setContactBusy(false); }
  }

  return <main>
    <header className="site-header">
      <a className="brand" href="#home" aria-label={`${site.name}, home`}><span className="brand-mark"><Sun size={22} strokeWidth={1.25}/><span>✦</span></span><span className="brand-copy"><strong>JUPITER</strong><small>ASTROLOGY CENTRE</small></span></a>
      <nav className={menuOpen ? "main-nav open" : "main-nav"} aria-label="Main navigation">{nav.map(item => <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</a>)}</nav>
      <a className="header-cta" href="#book">Book a session <ArrowUpRight size={14}/></a>
      <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"}>{menuOpen ? <X/> : <Menu/>}</button>
    </header>

    <section className="hero" id="home">
      <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-planet"><span>♃</span></div>
      <div className="hero-stars" aria-hidden="true">✦　 ·　　 ✧　　　·　✦　　　　·<br/>　·　　 ✦　　　　 ·　　　✧<br/>✧　　　　·　　✦　　　　 ·</div>
      <div className="hero-content">
        <div className="eyebrow"><span/> A LITTLE CLOSER TO THE STARS <span/></div>
        <h1>Discover your path<br/>through the <em>wisdom</em><br/>of astrology.</h1>
        <p className="hero-tagline">{site.tagline}</p>
        <p className="hero-description">A thoughtful space to pause, find perspective and reconnect with the possibilities written in your stars.</p>
        <div className="hero-actions"><a href="#book" className="button button-gold">Book a consultation <ArrowRight size={16}/></a><a href="#services" className="text-link">Explore our services <ArrowDown size={15}/></a></div>
      </div>
      <div className="hero-note"><span className="note-line"/> PERSONAL GUIDANCE, COSMIC PERSPECTIVE <span>01 / 04</span></div>
      <div className="hero-side-note">JUPITER · THE PLANET OF EXPANSION</div>
    </section>

    <section className="intro-band"><span>✳</span><p>Astrology offers a language for reflection — a way to meet life’s questions with curiosity, clarity and a little more wonder.</p><span>✳</span></section>

    <section className="section about-section" id="about">
      <div className="section-kicker"><span>01</span><span className="kicker-rule"/> OUR STORY</div>
      <div className="about-grid">
        <div className="about-art"><div className="portrait-frame"><div className="portrait-sun"/><div className="portrait-moon">☾</div><div className="portrait-person"><div className="head"/><div className="body"/><div className="shoulder"/></div><div className="portrait-caption">A PLACE TO FIND YOUR BEARINGS</div><div className="portrait-corner">✧</div></div><div className="about-quote">“The sky speaks<br/>in symbols. We’re<br/>here to listen.”</div></div>
        <div className="about-copy"><div className="eyebrow eyebrow-dark">MEET YOUR GUIDE</div><h2>Rooted in the stars.<br/><em>Here for your journey.</em></h2><p>Jupiter Astrology Centre is a welcoming space for personal astrology consultations. Whether you’re at a crossroads or simply curious, we’ll make room for the questions that matter to you.</p><p>Every reading is a conversation — grounded in your birth chart, shaped around your concerns, and offered with care. Astrology can invite reflection and perspective as you consider the choices ahead.</p><div className="astrologer-card"><span className="astrologer-initial">✧</span><span><strong>{site.astrologer} <a className="astrologer-handle" href={site.instagram} target="_blank" rel="noreferrer">@{site.instagramHandle}</a></strong><small>{site.credentials}</small></span><a href="#book" aria-label="Book with the astrologer"><ArrowUpRight size={17}/></a></div><div className="about-values"><div><span>01</span><strong>Our mission</strong><small>To make astrology a warm, thoughtful guide for life’s questions.</small></div><div><span>02</span><strong>Our approach</strong><small>Personal, respectful readings that leave space for your own wisdom.</small></div></div></div>
      </div>
    </section>

    <section className="services-section" id="services"><div className="section services-inner"><div className="section-heading"><div><div className="section-kicker"><span>02</span><span className="kicker-rule"/> WHAT WE OFFER</div><h2>Guidance for every<br/><em>turn in your story.</em></h2></div><p>Each session is personal, unhurried and centred on the questions you bring. Find the reading that feels right for you.</p></div><div className="service-grid">{services.map((service, index) => <article className="service-card" key={service.id}><div className="service-top"><span className="service-icon">{service.icon}</span><span className="service-number">0{index + 1}</span></div><div className="service-subtitle">{service.subtitle}</div><h3>{service.title}</h3><p>{service.description}</p><div className="service-meta"><span><Clock3 size={14}/>{service.duration}</span><strong>{formatPrice(service.price)}</strong></div><button className="service-book" onClick={() => { chooseService(service.id); document.querySelector("#book")?.scrollIntoView({ behavior: "smooth" }); }}>Book this reading <ArrowRight size={15}/></button></article>)}</div><p className="editable-note">Service descriptions, duration and prices are editable in <code>src/lib/site.ts</code>.</p></div></section>

    <section className="why-section"><div className="section why-inner"><div className="why-copy"><div className="section-kicker"><span>03</span><span className="kicker-rule"/> WHY JUPITER</div><h2>A little guidance<br/>can shift your <em>whole sky.</em></h2><p>We believe a good reading doesn’t tell you who to be. It helps you hear yourself more clearly.</p><a href="#book" className="button button-outline">Find your session <ArrowRight size={15}/></a></div><div className="why-points"><div><span className="why-icon"><Compass/></span><span><strong>Made personal</strong><small>Your reading begins with your chart and what’s on your mind.</small></span><span className="why-index">01</span></div><div><span className="why-icon"><MessageCircle/></span><span><strong>Space to be heard</strong><small>A welcoming, confidential conversation at your pace.</small></span><span className="why-index">02</span></div><div><span className="why-icon"><Sparkles/></span><span><strong>Clarity, not certainty</strong><small>Thoughtful perspective to help you explore your own next steps.</small></span><span className="why-index">03</span></div></div></div></section>

    <section className="testimonial-section" id="testimonials"><div className="section"><div className="testimonial-heading"><div className="section-kicker"><span>04</span><span className="kicker-rule"/> CLIENT REFLECTIONS</div><h2>Your experience,<br/><em>in your own words.</em></h2><p>{publishedReviews.length ? "Shared by clients who have given permission to publish their feedback." : "No approved reviews are displayed yet. If you’ve had a consultation, you can share an honest review below."}</p></div>{publishedReviews.length > 0 && <div className="testimonial-grid">{publishedReviews.map((review,index)=><article className="testimonial-card" key={`${review.display_name}-${index}`}><div className="stars" aria-label={`${review.rating} out of 5 stars`}>{Array.from({length:review.rating},(_,i)=><Star key={i}/>)}</div><p>“{review.review_text}”</p><div className="testimonial-person"><span>{review.display_name.slice(0,1)}</span><div><strong>{review.display_name}</strong><small>Verified and approved review</small></div></div></article>)}</div>}<form className="review-form" onSubmit={submitReview}><label>Your name<input name="displayName" required minLength={2} maxLength={80} placeholder="Name to display with your review"/></label><label>Your rating<select value={reviewRating} onChange={event=>setReviewRating(event.target.value)}><option value="5">5 stars · Excellent</option><option value="4">4 stars · Very good</option><option value="3">3 stars · Good</option><option value="2">2 stars · Fair</option><option value="1">1 star · Needs improvement</option></select></label><label className="review-text">Your review<textarea name="review" required minLength={15} maxLength={1500} rows={4} placeholder="Tell us about your experience…"/></label><label className="review-text">Booking reference <span className="optional">(optional, helps us verify your visit)</span><input name="bookingReference" maxLength={40} placeholder="e.g. JAC-2026-…"/></label><button className="button button-outline" disabled={reviewBusy}>{reviewBusy ? "Submitting…" : <>Submit your review <ArrowRight size={15}/></>}</button>{reviewStatus && <p className="form-feedback" role="status">{reviewStatus}</p>}<p className="review-note">Reviews are checked for authenticity and permission before they are published.</p></form></div></section>

    <section className="booking-section" id="book"><div className="section booking-inner"><div className="booking-copy"><div className="section-kicker"><span>05</span><span className="kicker-rule"/> BEGIN YOUR READING</div><h2>Let’s find a time<br/>for <em>your stars.</em></h2><p>Tell us a little about yourself and choose a session. We’ll take it from there.</p><div className="booking-aside"><span className="aside-icon">☼</span><span><strong>Details go to WhatsApp</strong><small>When you continue, your consultation details are prepared in a message to the centre.</small></span></div><div className="booking-aside"><span className="aside-icon">✧</span><span><strong>Need help choosing?</strong><small>Not sure which reading is right for you? Leave a note and we’ll help.</small></span></div></div>
      <form className="booking-form" onSubmit={submitBooking}><div className="form-title"><div><span>CONSULTATION REQUEST</span><h3>Tell us about you</h3></div><span className="required-note">* Required</span></div>
        <div className="form-grid"><label>Full name *<input required minLength={2} maxLength={100} value={form.fullName} onChange={e => setForm({...form, fullName:e.target.value})} placeholder="Your name" autoComplete="name"/></label><label>Email address *<input required type="email" maxLength={254} value={form.email} onChange={e => setForm({...form, email:e.target.value})} placeholder="you@example.com" autoComplete="email"/></label><label>Mobile number *<input required type="tel" pattern="\+?[0-9 ()-]{7,24}" value={form.phone} onChange={e => setForm({...form, phone:e.target.value})} placeholder="+91 98765 43210" autoComplete="tel"/></label><label>Place of birth *<input required minLength={2} maxLength={120} value={form.placeOfBirth} onChange={e => setForm({...form, placeOfBirth:e.target.value})} placeholder="City, country"/></label><label>Date of birth *<input required type="date" max={minDate} value={form.dateOfBirth} onChange={e => setForm({...form, dateOfBirth:e.target.value})}/></label><label>Time of birth *<input required type="time" value={form.timeOfBirth} onChange={e => setForm({...form, timeOfBirth:e.target.value})}/></label><label>Gender <span className="optional">(optional)</span><select value={form.gender} onChange={e => setForm({...form, gender:e.target.value})}><option value="">Prefer not to say</option><option>Woman</option><option>Man</option><option>Non-binary</option><option>Self-describe</option></select></label><label>Choose your reading *<select required value={form.serviceId || selectedService.id} onChange={e => chooseService(e.target.value)}>{services.map(item=><option key={item.id} value={item.id}>{item.title} · {formatPrice(item.price)}</option>)}</select></label><label>Preferred date *<input required type="date" min={minDate} value={form.preferredDate} onChange={e => setForm({...form, preferredDate:e.target.value})}/></label><label>Preferred time *<select required value={form.preferredTime} onChange={e => setForm({...form, preferredTime:e.target.value})}><option value="">Choose a time</option><option>Morning · 9 am–12 pm</option><option>Afternoon · 12–4 pm</option><option>Evening · 4–7 pm</option></select></label><label>How would you like to meet? *<select required value={form.method} onChange={e => setForm({...form, method:e.target.value})}><option>Online</option><option>Phone</option><option>In-person</option></select></label><label className="full-field">What would you like to explore? <span className="optional">(optional)</span><textarea maxLength={1500} rows={3} value={form.questions} onChange={e => setForm({...form, questions:e.target.value})} placeholder="Share anything you’d like us to keep in mind…"/></label></div>
        <div className="booking-total"><span>{activeService.title} <small>· {activeService.duration}</small></span><strong>{formatPrice(activeService.price)}</strong></div><p className="payment-note">Pay securely with Razorpay. After the payment is verified, WhatsApp will open with your consultation details so you can send the request.</p>
        <button className="button button-gold submit-button" disabled={bookingBusy}>{bookingBusy ? "Preparing secure checkout…" : <>Pay & continue to WhatsApp <ArrowRight size={16}/></>}</button>{paymentStatus && <p className="form-feedback" role="status">{paymentStatus}</p>}<p className="form-privacy">After successful payment, your form details and payment reference will be included in a WhatsApp message to {site.phone}.</p>
      </form></div></section>

    <section className="contact-section" id="contact"><div className="section contact-inner"><div className="contact-heading"><div className="section-kicker"><span>06</span><span className="kicker-rule"/> THE NEXT STEP</div><h2>Questions before<br/>you <em>look up?</em></h2><p>We’d be happy to help you find the right place to begin.</p><a className="contact-email" href={`mailto:${site.email}`}>{site.email}<ArrowUpRight size={16}/></a><div className="contact-social"><a href={site.instagram} aria-label="Instagram"><Instagram size={17}/></a><a href={site.facebook} aria-label="Facebook">f</a><a href={site.whatsapp} aria-label="WhatsApp"><MessageCircle size={17}/></a></div></div>
      <form className="contact-form" onSubmit={submitContact}><span className="form-overline">SEND A NOTE</span><label>Your name<input name="name" required minLength={2} maxLength={100} placeholder="How should we address you?"/></label><label>Email address<input name="email" type="email" required maxLength={254} placeholder="you@example.com"/></label><label>Your message<textarea name="message" required minLength={10} maxLength={2000} rows={3} placeholder="Tell us what’s on your mind…"/></label><button className="button button-outline" disabled={contactBusy}>{contactBusy ? "Sending…" : <>Send your message <ArrowRight size={15}/></>}</button>{contactStatus && <p className="form-feedback" role="status">{contactStatus}</p>}</form>
      <div className="contact-details"><div><span className="detail-icon">⌖</span><div><strong>Find us</strong><p>{site.address}</p><a href={site.map} target="_blank" rel="noreferrer">View map <ArrowUpRight size={12}/></a></div></div><div><span className="detail-icon">◷</span><div><strong>When we’re here</strong><p>{site.hours}</p><small>Sessions by appointment</small></div></div><div><span className="detail-icon">☏</span><div><strong>Give us a call</strong><p>{site.phone}</p><a href={`tel:${site.phone.replace(/[^+\d]/g,"")}`}>Call the centre <ArrowUpRight size={12}/></a></div></div></div></div></section>

    <footer className="site-footer"><div className="footer-main"><a className="brand footer-brand" href="#home"><span className="brand-mark"><Sun size={22} strokeWidth={1.25}/><span>✦</span></span><span className="brand-copy"><strong>JUPITER</strong><small>ASTROLOGY CENTRE</small></span></a><p>{site.tagline}</p><div className="footer-nav">{nav.map(item=><a href={item.href} key={item.href}>{item.label}</a>)}</div><a href="#home" className="back-top">Back to the beginning ↑</a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Jupiter Astrology Centre</span><span>Made with care, under the stars <span className="footer-star">✦</span></span><span>Astrology is for reflection and personal insight.</span></div></footer>
  </main>;
}
