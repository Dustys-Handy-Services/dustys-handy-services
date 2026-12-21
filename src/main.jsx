import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CalendarDays, ClipboardList, LayoutDashboard, Wrench, Plus, Clock3, MapPin, Check, X, Menu, ArrowUpRight, Phone, Mail, ChevronRight, CircleDollarSign, Settings, Hammer, CalendarCheck, Users } from 'lucide-react';
import './styles.css';
import { supabase } from './supabase';

const initialJobs = [
  { id: 1, customer: 'Sample customer', service: 'TV mounting', date: 'Today', time: '10:00 AM', address: 'Festus, MO', status: 'Approved', type: 'Instant booking', price: 95 },
  { id: 2, customer: 'Sample customer', service: 'Furniture assembly', date: 'Today', time: '1:00 PM', address: 'Arnold, MO', status: 'Needs approval', type: 'Approval required', price: 140 },
  { id: 3, customer: 'Sample customer', service: 'General handyman service', date: 'Tomorrow', time: '9:30 AM', address: 'Herculaneum, MO', status: 'Needs approval', type: 'Approval required', price: 0 }
];

const services = [
  { name: 'Furniture assembly', detail: 'Beds, desks, shelving and more', typical: 'Time varies by item and complexity.', mode: 'Request approval', price: 'Starting at $75 · first hour, then $25 per half-hour' },
  { name: 'Grill assembly', detail: 'Gas and charcoal grill assembly', typical: 'Typically about 1.5–3 hours.', mode: 'Request approval', price: 'Starting at $75 · first hour, then $25 per half-hour' },
  { name: 'TV mounting', detail: 'TV mounting and setup', typical: 'A typical TV mount takes about 1.5 hours.', mode: 'Request approval', price: 'Starting at $75 · first hour, then $25 per half-hour' },
  { name: 'General handyman service', detail: 'Small repairs, maintenance and general home projects', typical: 'Time depends on the task and what needs to be done.', mode: 'Request approval', price: 'Starting at $75 · first hour, then $25 per half-hour' }
];


function AuthGate() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (!error) setSession(data.session);
      setChecking(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setChecking(false);
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  if (checking) return <div className="recovery-page"><div className="recovery-card">Loading your owner account…</div></div>;
  if (!session) return <OwnerLogin />;
  return <App onSignOut={() => supabase.auth.signOut()} />;
}

function OwnerLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    if (forgot) {
      const redirectTo = window.location.origin + window.location.pathname;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      setBusy(false);
      if (resetError) setError(resetError.message);
      else setMessage('If an account exists for that email, a password-reset link has been sent. Check your inbox and spam folder.');
      return;
    }
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (signInError) setError(signInError.message);
  };

  return <div className="recovery-page"><div className="recovery-card">
    <div className="recovery-brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div>
    <div className="eyebrow">OWNER ACCESS</div>
    <h1>{forgot ? 'Reset your password' : 'Welcome back'}</h1>
    <p>{forgot ? 'Enter the email address for your owner account. We’ll send you a secure reset link.' : 'Sign in to manage your bookings and business schedule.'}</p>
    <form onSubmit={submit}>
      <label>Email address<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
      {!forgot && <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password"/></label>}
      {error && <div className="recovery-error" role="alert">{error}</div>}
      {message && <div className="auth-success" role="status">{message}</div>}
      <button className="primary recovery-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : forgot ? 'Send reset link' : 'Sign in'}</button>
    </form>
    <button className="auth-text-button" type="button" onClick={() => {setForgot(!forgot);setError('');setMessage('');}}>{forgot ? 'Back to sign in' : 'Forgot password?'}</button>
  </div></div>;
}

function formatBookingDate(value) {
  if (!value) return 'Date TBD';
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(date, today)) return 'Today';
  if (sameDay(date, tomorrow)) return 'Tomorrow';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatBookingTime(value) {
  if (!value) return 'Time TBD';
  const [hour, minute] = value.split(':').map(Number);
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function mapDatabaseBooking(row) {
  return {
    id: row.id,
    customer: row.customer,
    phone: row.phone,
    email: row.email,
    service: row.service,
    date: formatBookingDate(row.booking_date),
    time: formatBookingTime(row.booking_time),
    address: row.address,
    duration: row.duration === 'quote' ? '' : Number(row.duration),
    status: !row.status || ['pending', 'needs approval'].includes(String(row.status).trim().toLowerCase()) ? 'Needs approval' : String(row.status).trim().toLowerCase() === 'approved' ? 'Approved' : String(row.status).trim().toLowerCase() === 'declined' ? 'Declined' : row.status,
    type: row.booking_type === 'instant' ? 'Instant booking' : 'Approval required',
    price: Number(row.final_price ?? row.estimated_price ?? 0),
    originalPrice: Number(row.estimated_price ?? 0),
    notes: row.notes,
    photoPaths: Array.isArray(row.photo_paths) ? row.photo_paths : [],
    photoUrls: []
  };
}

function App({ onSignOut }) {
  const [page, setPage] = useState('Dashboard');
  const [jobs, setJobs] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [loadingBookings, setLoadingBookings] = useState(true);

  useEffect(() => {
    let active = true;
    const loadBookings = async () => {
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false });
      if (!active) return;
      if (error) {
        setNotice('We could not load bookings. Please refresh and try again.');
      } else {
        const mapped = await Promise.all((data || []).map(async row => {
          const job = mapDatabaseBooking(row);
          if (job.photoPaths.length) {
            const { data: signed } = await supabase.storage.from('booking-photos').createSignedUrls(job.photoPaths, 3600);
            job.photoUrls = (signed || []).filter(item => item.signedUrl).map(item => item.signedUrl);
          }
          return job;
        }));
        if (active) setJobs(mapped);
      }
      setLoadingBookings(false);
    };
    loadBookings();
    return () => { active = false; };
  }, []);

  const saveJobs = (next) => setJobs(next);
  const pending = jobs.filter(j => j.status === 'Needs approval').length;
  const today = jobs.filter(j => j.date === 'Today').length;

  const nav = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Bookings', icon: CalendarDays },
    { name: 'Services', icon: Wrench },
    { name: 'Settings', icon: Settings }
  ];

  async function changeStatus(id, status) {
    const { error } = await supabase.from('bookings').update({ status }).eq('id', id);
    if (error) {
      setNotice('We could not update that booking. Please try again.');
      return;
    }
    setJobs(current => current.map(j => j.id === id ? { ...j, status } : j));
    setNotice(status === 'Approved' ? 'Booking approved.' : 'Booking declined.');
    setTimeout(() => setNotice(''), 2600);
  }

  function applyAdjustment(id, amount, reason) {
    const next = jobs.map(j => {
      if (j.id !== id) return j;
      const originalPrice = Number(j.originalPrice ?? j.price ?? 0);
      const adjustmentAmount = Math.min(Math.max(0, Number(amount) || 0), originalPrice);
      return { ...j, originalPrice, adjustmentAmount, adjustmentReason: reason, price: originalPrice - adjustmentAmount };
    });
    saveJobs(next);
    setNotice('Price adjustment saved. No payment has been refunded.'); 
    setTimeout(() => setNotice(''), 3200);
  }

  async function addBooking(data) {
    const { data: row, error } = await supabase.from('bookings').insert({
      customer: data.customer.trim(),
      phone: data.phone.trim() || '',
      email: null,
      service: data.service,
      booking_date: data.date,
      booking_time: data.time,
      address: data.address.trim() || '',
      duration: String(data.duration),
      booking_type: 'approval',
      estimated_price: data.price,
      notes: data.notes.trim() || null,
      photo_paths: data.photoPaths || []
    }).select().single();
    if (error) {
      setNotice('We could not save that booking. Please try again.');
      return;
    }
    const job = mapDatabaseBooking(row);
    if (job.photoPaths.length) {
      const { data: signed } = await supabase.storage.from('booking-photos').createSignedUrls(job.photoPaths, 3600);
      job.photoUrls = (signed || []).filter(item => item.signedUrl).map(item => item.signedUrl);
    }
    saveJobs([job, ...jobs]);
    setShowForm(false);
    setPage('Bookings');
    setNotice('Booking added to your schedule.');
    setTimeout(() => setNotice(''), 2600);
  }

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div>
      <div className="side-label">WORKSPACE</div>
      <nav>{nav.map(item => <button key={item.name} className={page === item.name ? 'nav-item active' : 'nav-item'} onClick={() => { setPage(item.name); setMenuOpen(false); }}><item.icon size={18}/>{item.name}{item.name === 'Bookings' && pending > 0 && <b className="nav-count">{pending}</b>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="profile"><div className="avatar">D</div><div><strong>Business owner</strong><span>Dusty's Handy Services</span></div></div><div className="side-foot">Your business, organized.</div><button className="logout-button" onClick={onSignOut}>Sign out</button></div>
    </aside>
    {menuOpen && <button className="scrim" onClick={() => setMenuOpen(false)} aria-label="Close menu"/>}
    <main className="main">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu"><Menu/></button><div className="crumb">Workspace <ChevronRight size={14}/> <strong>{page}</strong></div><div className="top-actions"><a className="customer-preview-link" href="?book">Customer page</a><span className="today-label">OWNER VIEW</span><button className="primary small" onClick={() => setShowForm(true)}><Plus size={16}/> New booking</button></div></header>
      <div className="content">
        {notice && <div className="notice">{notice}</div>}
        {page === 'Dashboard' && <Dashboard jobs={jobs} pending={pending} today={today} loading={loadingBookings} onPage={setPage} onNew={() => setShowForm(true)} onStatus={changeStatus} onAdjust={applyAdjustment}/>}
        {page === 'Bookings' && <Bookings jobs={jobs} loading={loadingBookings} onStatus={changeStatus} onNew={() => setShowForm(true)} onAdjust={applyAdjustment}/>}
        {page === 'Services' && <Services/>}
        {page === 'Settings' && <SettingsPage/>}
      </div>
    </main>
    {showForm && <BookingModal onClose={() => setShowForm(false)} onSave={addBooking}/>}
  </div>;
}

function PageHeading({eyebrow, title, desc, action}) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>;
}

function Dashboard({ jobs, pending, today, loading, onPage, onNew, onStatus, onAdjust }) {
  const upcoming = jobs.slice(0, 4);
  return <>
    <PageHeading eyebrow="YOUR BUSINESS AT A GLANCE" title="Good to see you." desc="Here's what's happening with Dusty's Handy Services." action={<button className="primary" onClick={onNew}><Plus size={17}/> Add booking</button>}/>
    <div className="welcome-strip"><div className="welcome-icon"><Hammer size={22}/></div><div><strong>Let's get to work.</strong><span>Keep your jobs, schedule, and customers in one place.</span></div><span className="welcome-tag">BETA PREVIEW</span></div>
    <div className="stats-grid">
      <Stat icon={CalendarCheck} label="Today's jobs" value={today} note="On your schedule"/>
      <Stat icon={ClipboardList} label="Needs your approval" value={pending} note="Customer requests" alert={pending > 0}/>
      <Stat icon={Users} label="Total bookings" value={jobs.length} note="In this preview"/>
      <Stat icon={CircleDollarSign} label="Revenue tracking" value="Coming soon" note="We'll add job totals"/>
    </div>
    <div className="section-head"><div><h2>Upcoming bookings</h2><p>Your next scheduled work</p></div><button className="text-button" onClick={() => onPage('Bookings')}>View all <ArrowUpRight size={15}/></button></div>
    <div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : upcoming.length ? upcoming.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust}/>) : <Empty/>}</div>
    <div className="bottom-grid"><div className="panel quick-panel"><div className="panel-title"><div><h3>Quick actions</h3><p>Common things you'll do</p></div></div><button className="quick-action" onClick={onNew}><span className="quick-icon"><Plus/></span><span><b>Create a booking</b><small>Add a customer appointment</small></span><ChevronRight/></button><button className="quick-action" onClick={() => onPage('Services')}><span className="quick-icon"><Wrench/></span><span><b>Manage services</b><small>Set what customers can book</small></span><ChevronRight/></button></div>
      <div className="panel hours-panel"><div className="panel-title"><div><h3>Working hours</h3><p>Your current weekly availability</p></div><Clock3 size={18}/></div><div className="hours-row"><span>Mon, Tue, Thu, Fri</span><b>9–2 · 5–10</b></div><div className="hours-row"><span>Wednesday</span><b>10–2 · 5–10</b></div><div className="hours-row"><span>Saturday & Sunday</span><b>Flexible</b></div><small className="muted">Calendar sync will be configured in a later step.</small></div></div>
  </>;
}

function Stat({icon: Icon, label, value, note, alert}) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className={alert ? 'stat-icon alert' : 'stat-icon'}><Icon size={18}/></span></div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>; }

function JobRow({job, onStatus, onAdjust}) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState('25');
  const [customAmount, setCustomAmount] = useState('');
  const [reason, setReason] = useState('Job completed sooner than estimated');
  const pending = job.status === 'Needs approval';
  const originalPrice = Number(job.originalPrice ?? job.price ?? 0);
  const adjusted = Number(job.adjustmentAmount || 0);
  const submitAdjustment = (e) => {
    e.preventDefault();
    onAdjust(job.id, amount === 'custom' ? customAmount : amount, reason);
    setEditing(false);
  };
  return <div className="job-row-wrap"><div className="job-row"><div className="date-tile"><CalendarDays size={17}/><span>{job.date}</span></div><div className="job-main"><strong>{job.service}</strong><span>{job.customer} · {job.time}{job.duration ? ` · ${job.duration} hr` : ''}</span><small><MapPin size={12}/>{job.address}</small>{job.notes && <small className="job-notes">Job details: {job.notes}</small>}{job.photoUrls?.length > 0 && <div className="job-photo-links">{job.photoUrls.map((url,index)=><a key={index} href={url} target="_blank" rel="noreferrer">View photo {index+1}</a>)}</div>}</div><div className="job-price">{job.price ? `$ ${job.price}` : 'Estimate'}{adjusted > 0 && <small className="adjusted-label">Final price</small>}</div><div className={pending ? 'status pending' : 'status approved'}>{job.status}</div>{pending && <div className="job-actions"><button className="approve" onClick={() => onStatus(job.id, 'Approved')} title="Approve"><Check size={16}/></button><button className="decline" onClick={() => onStatus(job.id, 'Declined')} title="Decline"><X size={16}/></button></div>}</div>{job.status === 'Approved' && originalPrice > 0 && <div className="adjustment-area">{adjusted > 0 && <div className="adjustment-summary">Original: ${originalPrice} · Adjustment: -${adjusted} · Final: ${job.price}{job.adjustmentReason ? ` · ${job.adjustmentReason}` : ''}</div>}<button className="adjust-link" onClick={() => setEditing(!editing)}>{adjusted > 0 ? 'Edit price adjustment' : 'Adjust final price / refund'}</button>{editing && <form className="adjust-form" onSubmit={submitAdjustment}><label>Adjustment amount<select value={amount} onChange={e=>setAmount(e.target.value)}><option value="25">30 minutes — $25</option><option value="50">1 hour — $50</option><option value="75">1.5 hours — $75</option><option value="custom">Custom amount</option></select></label>{amount === 'custom' && <label>Custom amount ($)<input type="number" min="0" max={originalPrice} step="0.01" value={customAmount} onChange={e=>setCustomAmount(e.target.value)} required/></label>}<label>Reason<input value={reason} onChange={e=>setReason(e.target.value)} required/></label><div className="adjust-preview">Original ${originalPrice} − adjustment ${Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))} = final ${originalPrice-Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))}</div><div className="adjust-actions"><button type="button" className="secondary" onClick={()=>setEditing(false)}>Cancel</button><button type="submit" className="primary">Save adjustment</button></div><small>Records a price adjustment only. A real card refund requires payment processing to be connected.</small></form>}</div>}</div>;
}

function Bookings({jobs, loading, onStatus, onNew, onAdjust}) {
  const [filter, setFilter] = useState('All');
  const filtered = jobs.filter(j => filter === 'All' || j.status === filter);
  return <><PageHeading eyebrow="SCHEDULE & CUSTOMER REQUESTS" title="Bookings" desc="Review requests and keep track of upcoming jobs." action={<button className="primary" onClick={onNew}><Plus size={17}/> New booking</button>}/><div className="filters">{['All','Needs approval','Approved','Declined'].map(f => <button key={f} className={filter === f ? 'filter active' : 'filter'} onClick={() => setFilter(f)}>{f}</button>)}</div><div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : filtered.length ? filtered.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust}/>) : <Empty/>}</div></>;
}

function Empty() { return <div className="empty"><CalendarDays size={24}/><strong>No bookings here yet</strong><span>New appointments will show up here.</span></div>; }

function Services() {
  return <><PageHeading eyebrow="WHAT YOU OFFER" title="Your services" desc="A starting list of services for your customers."/><div className="service-grid">{services.map((s,i) => <div className="service-card" key={s.name}><div className="service-symbol"><Wrench size={19}/></div><div className="service-info"><h3>{s.name}</h3><p>{s.detail}</p><strong>{s.price}</strong><small className="service-typical">{s.typical}</small></div><span className={s.mode === 'Instant booking' ? 'service-mode instant' : 'service-mode'}>{s.mode}</span></div>)}</div><div className="info-box"><strong>Pricing includes the first hour.</strong><p>Each service starts at $75 for the first hour. Additional time is billed in 30-minute increments at $25 each ($50 per hour). Customers can request more time; you'll confirm the job scope before approval. For example, grill assembly commonly takes 1.5–3 hours, estimated at $100–$175.</p></div></>;
}

function SettingsPage() {
  return <><PageHeading eyebrow="BUSINESS PROFILE" title="Settings" desc="Your business details and scheduling preferences."/><div className="settings-card"><div className="settings-title"><div className="service-symbol"><Hammer/></div><div><h3>Dusty's Handy Services</h3><p>Business profile</p></div></div><div className="setting-line"><span><Mail size={16}/> Business email</span><b>DustysHandyServices@gmail.com</b></div><div className="setting-line"><span><MapPin size={16}/> Service area</span><b>Festus and surrounding areas, MO</b></div><div className="setting-line"><span><Clock3 size={16}/> Scheduling</span><b>Weekday split shifts · Weekends flexible</b></div></div><div className="info-box"><strong>Calendar connection not active yet.</strong><p>We'll work on connecting your iPhone Calendar after the booking flow is in place. This preview does not read or change your personal calendar.</p></div></>;
}

function BookingModal({onClose, onSave}) {
  const [form, setForm] = useState({customer:'', service:'Furniture assembly', date:'', time:'', address:'', phone:'', type:'Approval required', duration:'1', notes:''});
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key,value) => setForm(old => ({...old,[key]:value}));
  const estimatedPrice = form.duration === 'quote' ? 0 : 75 + Math.round((Number(form.duration) - 1) * 2) * 25;
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    if (photos.length > 5) { setSaving(false); setError('Please choose no more than 5 photos.'); return; }
    if (photos.some(file => file.size > 8 * 1024 * 1024)) { setSaving(false); setError('Each photo must be 8 MB or smaller.'); return; }
    const photoPaths = [];
    for (const file of photos) {
      const extension = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${crypto.randomUUID()}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('booking-photos').upload(path, file, {contentType:file.type, upsert:false});
      if (uploadError) { setSaving(false); setError('We could not upload your photos. Please try again, or save the booking without photos.'); return; }
      photoPaths.push(path);
    }
    await onSave({...form, duration:Number(form.duration), price:estimatedPrice, photoPaths, date:form.date});
    setSaving(false);
  };
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><form className="modal" onSubmit={submit}><div className="modal-head"><div><div className="eyebrow">NEW APPOINTMENT</div><h2>Create a booking</h2></div><button type="button" className="icon-button" onClick={onClose}><X/></button></div><label>Customer name<input required value={form.customer} onChange={e=>update('customer',e.target.value)} placeholder="Customer name"/></label><div className="form-grid"><label>Service<select value={form.service} onChange={e=>update('service',e.target.value)}>{services.map(s=><option key={s.name}>{s.name}</option>)}</select></label><label>Booking type<input value="Approval required" readOnly /></label></div><div className="form-grid"><label>Date<input required type="date" value={form.date} onChange={e=>update('date',e.target.value)}/></label><label>Preferred time<select required value={form.time} onChange={e=>update('time',e.target.value)}><option value="">Choose a time</option>{Array.from({length:96},(_,i)=>{const h=Math.floor(i/4),m=(i%4)*15,v=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;return <option key={v} value={v}>{new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</option>;})}</select></label></div><label>Job address<input value={form.address} onChange={e=>update('address',e.target.value)} placeholder="Street, city"/></label><div className="form-grid"><label>Phone number<input value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="Optional"/></label><label>Requested time<select value={form.duration} onChange={e=>update('duration',e.target.value)}>{Array.from({length:15},(_,i)=>(i+2)/2).map(hours=><option key={hours} value={hours}>{hours} {hours === 1 ? 'hour' : 'hours'}</option>)}<option value="quote">More than 8 hours — Request a quote</option></select></label></div><label>Describe the job <span className="optional">(optional, but helpful)</span><textarea rows="3" value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="Describe the work, furniture, parts, or anything I should know."/></label><label>Attach photos <span className="optional">(optional · up to 5 photos)</span><input type="file" accept="image/jpeg,image/png,image/heic,image/heif" multiple onChange={e=>setPhotos(Array.from(e.target.files || []).slice(0,5))}/><small className="customer-typical">JPG, PNG, or HEIC. Maximum 8 MB per photo. {photos.length} selected.</small></label>{error && <p className="form-error">{error}</p>}<div className="price-preview"><span>{form.duration === 'quote' ? 'Pricing' : 'Estimated price'}</span><strong>{form.duration === 'quote' ? 'Quote required' : `${estimatedPrice}`}</strong><small>{form.duration === 'quote' ? 'Large jobs require owner review and a custom quote before approval.' : 'First hour $75, plus $25 for each additional half-hour.'}</small></div><div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save booking'} <ChevronRight size={16}/></button></div></form></div>;
}


function CustomerBooking() {
  const [form, setForm] = useState({ customer: '', phone: '', email: '', service: 'Grill assembly', date: '', time: '', address: '', duration: '1', notes: '' });
  const [photos, setPhotos] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const update = (key, value) => setForm(old => ({ ...old, [key]: value }));
  const instant = false;
  const price = form.duration === 'quote' ? null : 75 + Math.round((Number(form.duration) - 1) * 2) * 25;
  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');
    if (photos.length > 5) {
      setSubmitting(false);
      setSubmitError('Please choose no more than 5 photos.');
      return;
    }
    if (photos.some(file => file.size > 8 * 1024 * 1024)) {
      setSubmitting(false);
      setSubmitError('Each photo must be 8 MB or smaller.');
      return;
    }
    const photoPaths = [];
    for (const file of photos) {
      const extension = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${crypto.randomUUID()}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('booking-photos').upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) {
        setSubmitting(false);
        setSubmitError('We could not upload your photos. Please try again, or send the request without photos.');
        return;
      }
      photoPaths.push(path);
    }
    const { error } = await supabase.from('bookings').insert({
      customer: form.customer.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      service: form.service,
      booking_date: form.date,
      booking_time: form.time,
      address: form.address.trim(),
      duration: String(form.duration),
      booking_type: 'approval',
      estimated_price: price === null ? 0 : price,
      notes: form.notes.trim() || null,
      photo_paths: photoPaths
    });
    setSubmitting(false);
    if (error) {
      setSubmitError('We could not send your request right now. Please try again or contact Dusty directly.');
      return;
    }
    setSubmitted(true);
  };
  return <div className="customer-page">
    <header className="customer-header"><div className="brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div><span>BOOK A SERVICE</span></header>
    <main className="customer-content">
      <div className="customer-hero"><div className="eyebrow">LOCAL HELP YOU CAN COUNT ON</div><h1>Let's get that project done.</h1><p>Tell us what you need, and we'll help get it on the schedule.</p></div>
      {submitted ? <div className="customer-success"><div className="success-icon"><Check size={25}/></div><h2>Thanks, {form.customer}!</h2><p>Your request has been sent to Dusty's Handy Services. It is not confirmed yet; Dusty will review it and contact you to confirm availability and details.</p><button className="primary" onClick={() => setSubmitted(false)}>Back to booking form</button></div> :
      <form className="customer-form" onSubmit={submit}>
        <div className="customer-form-heading"><div><h2>Request an appointment</h2><p>Fill in the details below to get started.</p></div><span className="service-mode">Owner approval required</span></div>
        <label>What service do you need?<select value={form.service} onChange={e=>update('service',e.target.value)}>{services.map(s=><option key={s.name} value={s.name}>{s.name}</option>)}</select><small className="customer-typical">{services.find(s=>s.name === form.service)?.typical}</small></label>
        <div className="customer-grid"><label>Your name<input required value={form.customer} onChange={e=>update('customer',e.target.value)} placeholder="Full name"/></label><label>Phone number<input required type="tel" value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="Best number to reach you"/></label></div>
        <label>Email address <span className="optional">(optional)</span><input type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@example.com"/></label>
        <label>Job address<input required value={form.address} onChange={e=>update('address',e.target.value)} placeholder="Street address, city, ZIP"/></label>
        <div className="customer-grid"><label>Preferred date<input required type="date" min={new Date().toISOString().slice(0,10)} value={form.date} onChange={e=>update('date',e.target.value)}/></label><label>Preferred start time<select required value={form.time} onChange={e=>update('time',e.target.value)}><option value="">Choose a time</option>{Array.from({length:96},(_,i)=>{const h=Math.floor(i/4),m=(i%4)*15,v=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;return <option key={v} value={v}>{new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</option>;})}</select></label></div>
        <label>Describe the job <span className="optional">(optional, but helpful)</span><textarea rows="4" value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="For example: assemble a king-size bed, two nightstands, and a dresser." /></label>
        <label>Attach photos <span className="optional">(optional · up to 5 photos)</span><input type="file" accept="image/jpeg,image/png,image/heic,image/heif" multiple onChange={e=>setPhotos(Array.from(e.target.files || []).slice(0,5))}/><small className="customer-typical">JPG, PNG, or HEIC. Maximum 8 MB per photo. {photos.length} selected.</small></label>
        <label>How much time should we allow?<select value={form.duration} onChange={e=>update('duration',e.target.value)}>{Array.from({length:15},(_,i)=>(i+2)/2).map(hours=><option key={hours} value={hours}>{hours} {hours === 1 ? 'hour' : 'hours'}</option>)}<option value="quote">More than 8 hours — Request a quote</option></select></label>
        <div className="customer-price"><div><span>{price === null ? 'Pricing' : 'Estimated service price'}</span><strong>{price === null ? 'Quote required' : `${price}`}</strong></div><small>{price === null ? 'For jobs over 8 hours, tell us what you need and Dusty will review the details and provide a custom quote before scheduling.' : 'First hour $75, then $25 for each additional half-hour. Final price and time may vary with the job, setup, and complexity. Typical times are estimates, not guarantees.'}</small></div>
        <div className="customer-booking-note"><strong>Owner approval required</strong><p>{form.duration === 'quote' ? 'This is a larger project. Dusty will review the details and contact you with a custom quote before scheduling.' : 'Dusty will review the job details and requested time, then contact you to confirm the appointment.'}</p></div>
        <button className="primary customer-submit" type="submit" disabled={submitting}>{submitting ? 'Sending request…' : 'Send booking request'} <ChevronRight size={17}/></button>
        {submitError && <p role="alert" className="customer-disclaimer">{submitError}</p>}
        <p className="customer-disclaimer">Submitting a request does not confirm an appointment. Dusty will review and confirm availability.</p>
      </form>}
      <footer className="customer-footer">Dusty's Handy Services · Festus, Missouri and surrounding areas</footer>
    </main>
  </div>;
}

function PasswordRecovery() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    let active = true;
    const prepareRecoverySession = async () => {
      try {
        let { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const access_token = hashParams.get('access_token');
          const refresh_token = hashParams.get('refresh_token');
          if (access_token && refresh_token) {
            const result = await supabase.auth.setSession({ access_token, refresh_token });
            if (result.error) throw result.error;
            session = result.data.session;
          } else {
            const code = new URLSearchParams(window.location.search).get('code');
            if (code) {
              const result = await supabase.auth.exchangeCodeForSession(code);
              if (result.error) throw result.error;
              session = result.data.session;
            }
          }
        }
        if (active && !session) setErrorMessage('This reset link did not provide an active recovery session. Please request a new password-reset email and open the newest link.');
      } catch (error) {
        if (active) setErrorMessage(error.message || 'We could not verify this password-reset link. Please request a new one.');
      } finally {
        if (active) setSessionReady(true);
      }
    };
    prepareRecoverySession();
    return () => { active = false; };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    if (password.length < 8) return setErrorMessage('Please choose a password with at least 8 characters.');
    if (password !== confirmPassword) return setErrorMessage('Those passwords do not match. Please try again.');
    setSubmitting(true);
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) {
      setSubmitting(false);
      setErrorMessage('Your reset session is no longer active. Please request a new password-reset email and open the newest link.');
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (error) return setErrorMessage(error.message || 'We could not update your password. The reset link may have expired or already been used.');
    setComplete(true);
  };

  return <div className="recovery-page"><div className="recovery-card">
    <div className="recovery-brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div>
    {complete ? <>
      <div className="success-icon"><Check size={25}/></div><h1>Password updated!</h1>
      <p>Your password has been changed successfully. You can now return to your owner dashboard and sign in with your new password.</p>
      <button className="primary recovery-submit" onClick={() => { window.location.href = window.location.pathname; }}>Return to dashboard</button>
    </> : <>
      <div className="eyebrow">ACCOUNT SECURITY</div><h1>Choose a new password</h1>
      <p>Enter and confirm the new password for your Dusty's Handy Services owner account.</p>
      <form onSubmit={submit}>
        <label>New password<input type="password" autoComplete="new-password" minLength="8" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" minLength="8" required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Enter it again"/></label>
        {errorMessage && <div className="recovery-error" role="alert">{errorMessage}</div>}
        {!sessionReady && <p>Verifying your reset link…</p>}
        <button className="primary recovery-submit" type="submit" disabled={submitting || !sessionReady}>{submitting ? 'Updating password…' : 'Save new password'}</button>
      </form>
    </>}
  </div></div>;
}

const isRecoveryLink = window.location.hash.includes('type=recovery') || new URLSearchParams(window.location.search).get('type') === 'recovery' || new URLSearchParams(window.location.search).has('code');
createRoot(document.getElementById('root')).render(isRecoveryLink ? <PasswordRecovery/> : window.location.search.includes('book') ? <CustomerBooking/> : <AuthGate/>);