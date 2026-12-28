import React, { useEffect, useMemo, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { CalendarDays, ClipboardList, LayoutDashboard, Wrench, Plus, Clock3, MapPin, Check, X, Menu, ArrowUpRight, Phone, Mail, ChevronRight, CircleDollarSign, Settings, Hammer, CalendarCheck, Users, Route, MessageSquare, Package, ScanLine, ChevronDown, Trash2 } from 'lucide-react';
import './styles.css';
import { supabase } from './supabase';

const initialJobs = [
  { id: 1, customer: 'Sample customer', service: 'TV mounting', date: 'Today', time: '10:00 AM', address: 'Festus, MO', status: 'Approved', type: 'Instant booking', price: 95 },
  { id: 2, customer: 'Sample customer', service: 'Furniture assembly', date: 'Today', time: '1:00 PM', address: 'Arnold, MO', status: 'Needs approval', type: 'Approval required', price: 140 },
  { id: 3, customer: 'Sample customer', service: 'General handyman service', date: 'Tomorrow', time: '9:30 AM', address: 'Herculaneum, MO', status: 'Needs approval', type: 'Approval required', price: 0 }
];

const defaultServiceCatalog = [
  { category: 'General handyman', name: 'Small home repairs & honey-do lists', detail: 'Small repairs, maintenance, and general home projects.', typical: 'Time depends on the task and scope.' },
  { category: 'Plumbing', name: 'Minor plumbing repairs', detail: 'Faucets, toilet fill valves, supply lines, and similar repairs.', typical: 'Describe the issue so Dusty can review the details.' },
  { category: 'Lighting & electrical', name: 'Light fixture replacement', detail: 'Basic light fixture replacements and small installations.', typical: 'All work is reviewed before approval.' },
  { category: 'Furniture & assembly', name: 'Furniture assembly', detail: 'Beds, desks, shelving, and more.', typical: 'Time varies by item and complexity.' },
  { category: 'Furniture & assembly', name: 'Grill assembly', detail: 'Gas and charcoal grill assembly.', typical: 'Typically about 1.5–3 hours.' },
  { category: 'Home installation', name: 'Shelves, mirrors & window treatments', detail: 'Shelves, mirrors, blinds, and curtain rods.', typical: 'Include links or photos when possible.' },
  { category: 'TV mounting', name: 'TV mounting', detail: 'TV mounting, positioning, and basic setup.', typical: 'A typical TV mount takes about 1.5 hours.' },
  { category: 'Home Maintenance & Preventative Care', name: 'Filter replacement', detail: 'Furnace and HVAC filter replacement and reminders.', typical: 'Include filter size if known.' },
  { category: 'Home Maintenance & Preventative Care', name: 'Gutter cleaning', detail: 'Routine gutter cleaning and basic maintenance.', typical: 'Access and home height affect the job.' },
  { category: 'Home Maintenance & Preventative Care', name: 'Seasonal home maintenance', detail: 'Seasonal checkups and customer maintenance checklists.', typical: 'Tell us what you would like checked.' },
  { category: 'Other / Not Listed', name: 'Other / not listed', detail: 'Have a different project? Tell us what you need.', typical: 'Dusty will review the request.' }
];


function renderNotesWithLinks(notes) {
  const parts = String(notes || '').split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, index) => /^https?:\/\//i.test(part)
    ? <a key={index} href={part} target="_blank" rel="noreferrer">{part}</a>
    : part);
}


function AuthGate() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [access, setAccess] = useState(null);
  const [workCardResult, setWorkCardResult] = useState(null);
  const userId = session?.user?.id || null;
  useEffect(() => { setWorkCardResult(null); }, [userId]);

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

  useEffect(() => {
    let active = true;
    if (!userId) {
      setAccess(null);
      return;
    }
    setAccess({ userId, status: 'checking' });
    supabase.rpc('is_owner').then(({ data, error }) => {
      if (active) setAccess({ userId, status: error ? 'error' : data === true ? 'allowed' : 'denied' });
    }).catch(() => {
      if (active) setAccess({ userId, status: 'error' });
    });
    return () => { active = false; };
  }, [userId]);

  if (checking || (userId && (access?.userId !== userId || access.status === 'checking'))) {
    return <div className="recovery-page"><div className="recovery-card">Checking your owner access…</div></div>;
  }
  if (!session) return <OwnerLogin />;
  if (access?.status !== 'allowed') return <div className="recovery-page"><div className="recovery-card">
    <div className="recovery-brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div>
    <h1>{access?.status === 'error' ? 'Could not verify access' : 'Owner access only'}</h1>
    <p>{access?.status === 'error' ? 'Please refresh or sign in again to verify your owner account.' : 'This account does not have access to the business dashboard. You can still request a service.'}</p>
    <div className="modal-actions" style={{flexWrap:"wrap"}}><a className="secondary" href="?account">My account</a><a className="secondary" href="?book">Request a service</a><button className="primary" onClick={()=>supabase.auth.signOut()}>Sign out</button></div>
  </div></div>;
  return <App key={userId+':'+(workCardResult?.sequence||0)} workCardResult={workCardResult} onWorkCardRemoved={result=>setWorkCardResult(current=>({...result,sequence:(current?.sequence||0)+1}))} onSignOut={() => supabase.auth.signOut()} />;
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

function validMileage(value) {
  return String(value ?? '').trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 1000000;
}
function roundMileage(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}
function estimatedRoundTrip(oneWay) {
  return oneWay == null ? null : roundMileage(roundMileage(oneWay) * 2);
}

function mapDatabaseBooking(row) {
  return {
    id: row.id,
    businessCustomerId: row.business_customer_id,
    archivedAt: row.archived_at || null,
    archiveHistoryId: row.archive_history_id || null,
    customer: row.customer,
    phone: row.phone,
    email: row.email,
    contactPreferences: Array.isArray(row.contact_preferences) ? row.contact_preferences : [],
    service: row.service,
    date: formatBookingDate(row.booking_date),
    rawDate: row.booking_date,
    time: formatBookingTime(row.booking_time),
    rawTime: String(row.booking_time || '').slice(0, 5),
    address: row.address,
    duration: row.duration === 'quote' ? '' : Number(row.duration),
    status: !row.status || ['pending', 'needs approval'].includes(String(row.status).trim().toLowerCase()) ? 'Needs approval' : String(row.status).trim().toLowerCase() === 'approved' ? 'Approved' : String(row.status).trim().toLowerCase() === 'declined' ? 'Declined' : String(row.status).trim().toLowerCase() === 'completed' ? 'Completed' : row.status,
    type: row.booking_type === 'instant' ? 'Instant booking' : 'Approval required',
    price: Number(row.final_price ?? row.estimated_price ?? 0),
    amountPaid: Number(row.amount_paid || 0),
    businessMiles: Number(row.business_miles || 0),
    mileageEstimateAvailable: Object.prototype.hasOwnProperty.call(row, 'estimated_one_way_miles'),
    estimatedOneWayMiles: row.estimated_one_way_miles == null ? null : Number(row.estimated_one_way_miles),
    originalPrice: Number(row.estimated_price ?? 0),
    notes: row.notes,
    photoPaths: Array.isArray(row.photo_paths) ? row.photo_paths : [],
    photoUrls: []
  };
}

function App({ onSignOut, workCardResult, onWorkCardRemoved }) {
  const [page, setPage] = useState(() => {
    if (workCardResult) return 'Bookings';
    try {
      const saved = sessionStorage.getItem('dustys-owner-page');
      return ['Dashboard','Bookings','Customers','Calendar','Messages','Business Overview','Payments','Mileage','Expenses','Inventory','Equipment Catalog','Tips','Services','Settings'].includes(saved) ? saved : 'Dashboard';
    } catch { return 'Dashboard'; }
  });
  useEffect(() => {
    try { sessionStorage.setItem('dustys-owner-page', page); } catch {}
  }, [page]);
  const [jobs, setJobs] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [bookingCustomer,setBookingCustomer]=useState(null);
  const filterBookingDone=useRef(null);
  const [approvalJob,setApprovalJob]=useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [businessMenuOpen, setBusinessMenuOpen] = useState(false);
  const mutationNotice = workCardResult ? (workCardResult.archived ? 'Work card archived. Financial records and inventory are unchanged.' : workCardResult.restored_booking_id ? 'Work card restored. Create new customer links if needed.' : workCardResult.replacement_booking_id ? 'Replacement created. Review the new work card before approving it.' : 'Work card deleted. Loading updated business records.') : '';
  const [notice, setNotice] = useState(mutationNotice);
  useEffect(() => {
    if (!mutationNotice) return;
    const timer = setTimeout(() => setNotice(current => current === mutationNotice ? '' : current), 7000);
    return () => clearTimeout(timer);
  }, [mutationNotice]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [proposalJob, setProposalJob] = useState(null);
  const [selectedBookingId, setSelectedBookingId] = useState(workCardResult?.replacement_booking_id || workCardResult?.restored_booking_id || null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerWorkCard, setCustomerWorkCard] = useState(null);
  React.useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [page, selectedBookingId, selectedCustomer, customerWorkCard]);
  const [bookingFilter, setBookingFilter] = useState('All');
  const [expenses, setExpenses] = useState([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [tips, setTips] = useState([]);
  const [loadingTips, setLoadingTips] = useState(true);
  const [payments, setPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(true);
  const [bookingMessages, setBookingMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [appointmentRequests,setAppointmentRequests]=useState([]);
  const [communicationRefresh,setCommunicationRefresh]=useState(0);
  useEffect(()=>{
    const refreshCommunication=()=>{if(document.visibilityState==='visible')setCommunicationRefresh(v=>v+1);};
    document.addEventListener('visibilitychange',refreshCommunication);
    return()=>document.removeEventListener('visibilitychange',refreshCommunication);
  },[]);
  const [requestError,setRequestError]=useState('');
  useEffect(()=>{
    let active=true;
    supabase.from('appointment_requests').select('*').order('created_at',{ascending:false}).then(({data,error})=>{if(active){setRequestError(error?'Could not load appointment requests. Refresh to try again.':'');if(!error)setAppointmentRequests(data||[]);}});
    return ()=>{active=false;};
  },[page,communicationRefresh]);
  async function reviewAppointmentRequest(id,status){
    const {error}=await supabase.from('appointment_requests').update({status,resolved_at:status==='resolved'?new Date().toISOString():null}).eq('id',id);
    if(error){setRequestError('Could not update request. Please try again.');return;}
    setAppointmentRequests(current=>current.map(r=>r.id===id?{...r,status}:r));setRequestError('');
  }

  const [inventoryItems, setInventoryItems] = useState([]);
  const [loadingInventory, setLoadingInventory] = useState(true);
  const [inventoryPurchases, setInventoryPurchases] = useState([]);
  const [loadingInventoryPurchases, setLoadingInventoryPurchases] = useState(true);
  const [inventoryAdjustments, setInventoryAdjustments] = useState([]);
  const [loadingInventoryAdjustments, setLoadingInventoryAdjustments] = useState(true);
  const [bookingMaterials, setBookingMaterials] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [materialsReady, setMaterialsReady] = useState(false);
  const [serviceItems, setServiceItems] = useState([]);
  const [loadingServices, setLoadingServices] = useState(true);

  useEffect(() => {
    let active = true;
    let loadVersion = 0;
    let lastLoadStarted = 0;
    const loadBookings = async () => {
      const version = ++loadVersion;
      lastLoadStarted = Date.now();
      const [{ data, error }, { data: proposals }, {data: visits,error: visitError}] = await Promise.all([
        supabase.from('bookings').select('*').order('created_at', { ascending: false }),
        supabase.from('booking_proposals').select('*').order('created_at', { ascending: false }),
        supabase.from('booking_visits').select('*').order('visit_number')
      ]);
      if (!active || version !== loadVersion) return;
      if (error) {
        setNotice('We could not load bookings. Please refresh and try again.');
      } else {
        const latestProposals = new Map();
        (proposals || []).forEach(proposal => {
          if (!latestProposals.has(proposal.booking_id)) latestProposals.set(proposal.booking_id, proposal);
        });
        const mapped = await Promise.all((data || []).map(async row => {
          const job = mapDatabaseBooking(row);
          job.visits = (visits||[]).filter(v=>v.booking_id===row.id);
          job.visitsUnavailable = Boolean(visitError);
          const proposal = latestProposals.get(row.id);
          if (proposal && !(proposal.status === 'awaiting_customer' && proposal.expires_at && new Date(proposal.expires_at).getTime() <= Date.now())) {
            job.proposalStatus = proposal.status;
            job.proposalType = proposal.proposal_type;
            job.proposalResponse = proposal.response;
          }
          if (job.photoPaths.length) {
            const { data: signed } = await supabase.storage.from('booking-photos').createSignedUrls(job.photoPaths, 3600);
            job.photoUrls = (signed || []).filter(item => item.signedUrl).map(item => item.signedUrl);
          }
          return job;
        }));
        if (active && version === loadVersion) setJobs(mapped);
      }
      if (active && version === loadVersion) setLoadingBookings(false);
    };
    const refreshOnReturn = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoadStarted > 1200) loadBookings();
    };
    loadBookings();
    window.addEventListener('focus', refreshOnReturn);
    document.addEventListener('visibilitychange', refreshOnReturn);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshOnReturn);
      document.removeEventListener('visibilitychange', refreshOnReturn);
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInventory() {
      const { data, error } = await supabase.from('inventory_items').select('*').order('name', { ascending: true });
      if (!active) return;
      if (error) setNotice('We could not load inventory. Please refresh and try again.');
      else setInventoryItems(data || []);
      setLoadingInventory(false);
    }
    loadInventory();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInventoryPurchases() {
      const { data, error } = await supabase.from('inventory_purchases').select('*').order('purchase_date', { ascending: false }).order('created_at', { ascending: false });
      if (!active) return;
      if (error) setNotice('We could not load inventory purchase history. Please refresh and try again.');
      else setInventoryPurchases(data || []);
      setLoadingInventoryPurchases(false);
    }
    loadInventoryPurchases();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInventoryAdjustments() {
      const { data, error } = await supabase.from('inventory_adjustments').select('*').order('created_at', { ascending: false });
      if (!active) return;
      if (error) setNotice('We could not load inventory adjustment history. Please refresh and try again.');
      else setInventoryAdjustments(data || []);
      setLoadingInventoryAdjustments(false);
    }
    loadInventoryAdjustments();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadBookingMaterials() {
      const { data, error } = await supabase.from('booking_materials').select('*').order('created_at', { ascending: false });
      if (!active) return;
      if (error) setNotice('We could not load job materials. Please refresh and try again.');
      else { setBookingMaterials(data || []); setMaterialsReady(true); }
      setLoadingMaterials(false);
    }
    loadBookingMaterials();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadBookingMessages() {
      const { data, error } = await supabase.from('booking_messages').select('*').order('created_at', { ascending: true });
      if (!active) return;
      if (error) setNotice('We could not load customer messages. Please refresh and try again.');
      else setBookingMessages(data || []);
      setLoadingMessages(false);
    }
    loadBookingMessages();
    return () => { active = false; };
  }, [page,communicationRefresh]);

  useEffect(() => {
    let active = true;
    async function loadTips() {
      const { data, error } = await supabase.from('business_tips').select('*').order('tip_date', { ascending: false }).order('created_at', { ascending: false });
      if (!active) return;
      if (error) setNotice('We could not load tips. Please refresh and try again.');
      else setTips(data || []);
      setLoadingTips(false);
    }
    loadTips();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadPayments() {
      const { data, error } = await supabase.from('business_payments').select('*').order('payment_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
      if (!active) return;
      if (error) setNotice('We could not load payment history. Please refresh and try again.');
      else setPayments(data || []);
      setLoadingPayments(false);
    }
    loadPayments();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadExpenses() {
      const { data, error } = await supabase.from('business_expenses').select('*').order('expense_date', { ascending: false }).order('created_at', { ascending: false });
      if (!active) return;
      if (error) setNotice('We could not load expenses. Please refresh and try again.');
      else {
        const receiptPaths = (data || []).filter(item => item.receipt_path).map(item => item.receipt_path);
        let signedByPath = {};
        if (receiptPaths.length) {
          const { data: signed } = await supabase.storage.from('booking-photos').createSignedUrls(receiptPaths, 3600);
          (signed || []).forEach(item => { if (item.signedUrl) signedByPath[item.path] = item.signedUrl; });
        }
        setExpenses((data || []).map(item => ({...item, receiptUrl: signedByPath[item.receipt_path] || ''})));
      }
      setLoadingExpenses(false);
    }
    loadExpenses();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadServices() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { if (active) setLoadingServices(false); return; }
      const { data, error } = await supabase.from('business_services').select('*').eq('owner_id', user.id).order('sort_order').order('name');
      if (!active) return;
      if (error) { setNotice('We could not load services. Please refresh and try again.'); setLoadingServices(false); return; }
      if (!data?.length) {
        const rows = defaultServiceCatalog.map((item, index) => ({ ...item, owner_id: user.id, active: true, sort_order: index }));
        const { data: seeded, error: seedError } = await supabase.from('business_services').insert(rows).select();
        if (seedError) setNotice('Your service list could not be initialized. Please refresh and try again.');
        else setServiceItems(seeded || []);
      } else setServiceItems(data);
      setLoadingServices(false);
    }
    loadServices();
    return () => { active = false; };
  }, []);

  async function saveService(item) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setNotice('Please sign in again before saving a service.'); return false; }
    const payload = { owner_id: user.id, category: item.category, name: item.name.trim(), detail: item.detail.trim() || null, typical: item.typical.trim() || null, updated_at: new Date().toISOString() };
    const query = item.id ? supabase.from('business_services').update(payload).eq('id', item.id).select().single() : supabase.from('business_services').insert({ ...payload, active: true, sort_order: serviceItems.length }).select().single();
    const { data, error } = await query;
    if (error) { setNotice(error.code === '23505' ? 'A service with that name already exists.' : 'We could not save that service. Please try again.'); return false; }
    setServiceItems(current => item.id ? current.map(entry => entry.id === data.id ? data : entry) : [...current, data]);
    setNotice('Service saved.'); setTimeout(() => setNotice(''), 2500); return true;
  }

  async function toggleService(item) {
    const { data, error } = await supabase.from('business_services').update({ active: !item.active, updated_at: new Date().toISOString() }).eq('id', item.id).select().single();
    if (error) { setNotice('We could not update that service. Please try again.'); return; }
    setServiceItems(current => current.map(entry => entry.id === data.id ? data : entry));
  }

  async function deleteService(item) {
    if (!window.confirm('Permanently delete "' + item.name + '"? Existing bookings will keep their saved service name.')) return;
    const { error } = await supabase.from('business_services').delete().eq('id', item.id);
    if (error) { setNotice('We could not delete that service. Please try again.'); return; }
    setServiceItems(current => current.filter(entry => entry.id !== item.id));
  }

  async function saveInventoryItem(item) {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before saving inventory.'); return false; }
    const payload = { owner_id:user.id, name:String(item.name || '').trim(), description:String(item.description || '').trim() || null, purchase_cost:Number(item.purchase_cost || 0), selling_price:Number(item.selling_price || 0), quantity_on_hand:Number(item.quantity_on_hand || 0), reorder_level:Number(item.reorder_level || 0), barcode:String(item.barcode || '').trim() || null, updated_at:new Date().toISOString() };
    if (!payload.name || [payload.purchase_cost,payload.selling_price,payload.quantity_on_hand,payload.reorder_level].some(value => !Number.isFinite(value) || value < 0)) { setNotice('Enter an item name and valid non-negative amounts.'); return false; }
    for(const key of ['supplier_unit_cost','supplier_shipping_per_unit','supplier_markup_percent']){
      if(Object.prototype.hasOwnProperty.call(item,key)){
        const value=item[key];
        if(value!==null&&(!Number.isFinite(Number(value))||Number(value)<0)){setNotice('Enter valid supplier pricing.');return false;}
        payload[key]=value===null?null:Number(value);
      }
    }
    if(Object.prototype.hasOwnProperty.call(item,'supplier_auto_price'))payload.supplier_auto_price=item.supplier_auto_price!==false;
    else if(item.id){
      const previous=inventoryItems.find(entry=>entry.id===item.id);
      // A direct manual change from the standard Inventory editor also opts out of auto pricing.
      if(previous&&Object.prototype.hasOwnProperty.call(previous,'supplier_auto_price')&&Number(previous.selling_price||0)!==payload.selling_price)payload.supplier_auto_price=false;
    }
    const query = item.id ? supabase.from('inventory_items').update(payload).eq('id',item.id).select().single() : supabase.from('inventory_items').insert(payload).select().single();
    const { data, error } = await query;
    if (error) { setNotice('We could not save that inventory item. Please try again.'); return false; }
    setInventoryItems(current => item.id ? current.map(entry => entry.id === data.id ? data : entry).sort((a,b) => a.name.localeCompare(b.name)) : [...current,data].sort((a,b) => a.name.localeCompare(b.name)));
    setNotice(item.id ? 'Inventory item updated.' : 'Inventory item added.'); setTimeout(() => setNotice(''),2600); return data;
  }

  async function updateInventoryPricing(id,pricing) {
    const {data:{user}}=await supabase.auth.getUser();
    if(!user)return false;
    const payload={selling_price:pricing.selling_price,supplier_unit_cost:pricing.supplier_unit_cost,supplier_shipping_per_unit:pricing.supplier_shipping_per_unit,supplier_markup_percent:pricing.supplier_markup_percent,supplier_auto_price:pricing.supplier_auto_price,updated_at:new Date().toISOString()};
    if([pricing.selling_price,pricing.supplier_unit_cost,pricing.supplier_shipping_per_unit,pricing.supplier_markup_percent].some(v=>v!==null&&(!Number.isFinite(Number(v))||Number(v)<0))||typeof pricing.supplier_auto_price!=='boolean')return false;
    // Supplier estimates and selling price are not stock purchases and must not overwrite weighted inventory cost.
    const {data,error}=await supabase.from('inventory_items').update(payload).eq('id',id).eq('owner_id',user.id).eq('active',true).select().single();
    if(error||!data)return false;
    setInventoryItems(current=>current.map(item=>item.id===data.id?data:item));
    return data;
  }

  async function recordInventoryPurchase(purchase) {
    const item = inventoryItems.find(entry => entry.id === purchase.inventory_item_id);
    const quantity = Number(purchase.quantity);
    const totalCost = Number(purchase.total_cost);
    if (!item || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(totalCost) || totalCost < 0) { setNotice('Choose an inventory item and enter a valid quantity and total cost.'); return false; }
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before recording an inventory purchase.'); return false; }
    const oldQuantity = Number(item.quantity_on_hand || 0);
    const oldUnitCost = Number(item.purchase_cost || 0);
    const newQuantity = oldQuantity + quantity;
    const unitCost = totalCost / quantity;
    const weightedCost = newQuantity > 0 ? ((oldQuantity * oldUnitCost) + totalCost) / newQuantity : unitCost;
    const { data: savedPurchase, error: purchaseError } = await supabase.from('inventory_purchases').insert({
      owner_id:user.id, inventory_item_id:item.id, item_name:item.name,
      purchase_date:purchase.purchase_date || new Date().toISOString().slice(0,10),
      quantity, total_cost:totalCost, unit_cost:unitCost,
      vendor:String(purchase.vendor || '').trim() || null,
      notes:String(purchase.notes || '').trim() || null
    }).select().single();
    if (purchaseError) { setNotice('We could not save that purchase. Please try again.'); return false; }
    const { data: updatedItem, error: itemError } = await supabase.from('inventory_items').update({
      quantity_on_hand:newQuantity, purchase_cost:weightedCost, updated_at:new Date().toISOString()
    }).eq('id',item.id).select().single();
    if (itemError || !updatedItem) {
      await supabase.from('inventory_purchases').delete().eq('id',savedPurchase.id);
      setNotice('The inventory item could not be updated. The purchase record was rolled back; please try again.');
      return false;
    }
    setInventoryItems(current => current.map(entry => entry.id === updatedItem.id ? updatedItem : entry).sort((a,b) => a.name.localeCompare(b.name)));
    setInventoryPurchases(current => [savedPurchase,...current]);
    setNotice('Purchase recorded. ' + item.name + ' stock increased by ' + quantity + ', and its average cost is now ' + weightedCost.toFixed(2) + ' per item.');
    setTimeout(() => setNotice(''),4000);
    return true;
  }

  async function recordInventoryAdjustment(adjustment) {
    const item = inventoryItems.find(entry => entry.id === adjustment.inventory_item_id);
    const quantity = Number(adjustment.quantity);
    const type = adjustment.adjustment_type;
    const reason = String(adjustment.reason || '').trim();
    if (!item || !['add','remove'].includes(type) || !Number.isFinite(quantity) || quantity <= 0 || !reason) {
      setNotice('Choose an item, adjustment type, quantity, and reason.');
      return false;
    }
    const currentStock = Number(item.quantity_on_hand || 0);
    const nextStock = type === 'add' ? currentStock + quantity : currentStock - quantity;
    if (item && nextStock < 0) {
      setNotice('You cannot remove more stock than you currently have.');
      return false;
    }
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before adjusting inventory.'); return false; }
    const { data: savedAdjustment, error: adjustmentError } = await supabase.from('inventory_adjustments').insert({
      owner_id:user.id,
      inventory_item_id:item.id,
      item_name:item.name,
      adjustment_type:type,
      quantity,
      reason,
      notes:String(adjustment.notes || '').trim() || null
    }).select().single();
    if (adjustmentError) { setNotice('We could not save that inventory adjustment. Please try again.'); return false; }
    let updateQuery = supabase.from('inventory_items').update({ quantity_on_hand:nextStock, updated_at:new Date().toISOString() }).eq('id',item.id);
    if (type === 'remove') updateQuery = updateQuery.gte('quantity_on_hand', quantity);
    const { data: updatedItem, error: itemError } = await updateQuery.select().maybeSingle();
    if (itemError || !updatedItem) {
      await supabase.from('inventory_adjustments').delete().eq('id',savedAdjustment.id);
      setNotice('Stock could not be updated. The adjustment record was rolled back; refresh inventory and try again.');
      return false;
    }
    setInventoryItems(current => current.map(entry => entry.id === updatedItem.id ? updatedItem : entry).sort((a,b) => a.name.localeCompare(b.name)));
    setInventoryAdjustments(current => [savedAdjustment,...current]);
    setNotice((type === 'add' ? 'Added ' : 'Removed ') + quantity + ' from ' + item.name + '. Stock adjustment recorded; purchase cost and income were not changed.');
    setTimeout(() => setNotice(''),4000);
    return true;
  }

  async function refreshFilterAccounting(bookingId) {
    if (!bookingId) return;
    const [b,m,i]=await Promise.all([supabase.from('bookings').select('*').eq('id',bookingId).single(),supabase.from('booking_materials').select('*').eq('booking_id',bookingId),supabase.from('inventory_items').select('*')]);
    if(b.error||m.error||i.error){setNotice('Filter service saved. Refresh the app to see updated accounting.');return;}
    setJobs(old=>old.map(j=>j.id===bookingId?{...j,price:Number(b.data.final_price??b.data.estimated_price??0)}:j));
    setBookingMaterials(old=>[...(m.data||[]),...old.filter(x=>x.booking_id!==bookingId)]);
    setInventoryItems(i.data||[]);
  }

  async function addBookingMaterial(material) {
    const job = jobs.find(item => item.id === material.booking_id);
    const item = inventoryItems.find(entry => entry.id === material.inventory_item_id);
    const quantity = Number(material.quantity);
    if(bookingMaterials.some(x=>x.booking_id===material.booking_id&&x.filter_history_id&&((material.inventory_item_id&&(x.inventory_item_id===material.inventory_item_id||x.direct_purchase_item_id===material.inventory_item_id))||(!material.inventory_item_id&&String(x.item_name).trim().toLowerCase()===String(material.item_name||'').trim().toLowerCase())))){setNotice('This product is already linked to a filter service. Edit it in The Great Filter Hunt instead.');return false;}
    if (!material.inventory_item_id) {
      const customerSupplied=material.source==='customer';
      const name = String(material.item_name || '').trim(), cost = customerSupplied?0:Number(material.unit_cost), price = customerSupplied?0:Number(material.unit_price);
      if (!job || !name || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(cost) || cost < 0 || !Number.isFinite(price) || price < 0) { setNotice('Enter valid material details.'); return false; }
      const charge = !customerSupplied&&material.charge_customer ? Math.round(price * quantity * 100)/100 : 0;
      const {data:{user}} = await supabase.auth.getUser();
      if (!user) return false;
      const {data:saved,error} = await supabase.from('booking_materials').insert({owner_id:user.id,booking_id:job.id,inventory_item_id:null,item_name:name,quantity,unit_cost:cost,unit_price:price,customer_charge:charge,notes:customerSupplied?'Customer supplied':'Purchased for job'}).select().single();
      if (error) {setNotice('Could not save material: '+error.message);return false;}
      if(customerSupplied){setBookingMaterials(current=>[saved,...current]);setNotice('Customer-supplied material recorded. No product charge or inventory movement.');return true;}
      const nextPrice = Number(job.price || 0)+charge;
      const {error:bookingError} = await supabase.from('bookings').update({final_price:nextPrice}).eq('id',job.id);
      if (bookingError) {await supabase.from('booking_materials').delete().eq('id',saved.id);setNotice('Could not update job total.');return false;}
      setBookingMaterials(current=>[saved,...current]);setJobs(current=>current.map(entry=>entry.id===job.id?{...entry,price:nextPrice}:entry));setNotice('Purchased material added to job.');return true;
    }
    if (!job || !item || !Number.isFinite(quantity) || quantity <= 0) { setNotice('Choose an inventory item and enter a valid quantity.'); return false; }
    const currentStock = Number(item.quantity_on_hand || 0);
    if (quantity > currentStock) { setNotice(`Only ${currentStock} ${item.name} available in inventory.`); return false; }
    const charge = material.charge_customer ? Number(item.selling_price || 0) * quantity : 0;
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before adding job materials.'); return false; }
    const { data: updatedStock, error: stockError } = await supabase.from('inventory_items').update({ quantity_on_hand: currentStock - quantity, updated_at: new Date().toISOString() }).eq('id', item.id).gte('quantity_on_hand', quantity).select().maybeSingle();
    if (stockError || !updatedStock) { setNotice('Inventory could not be updated. Refresh inventory and try again.'); return false; }
    const { data: savedMaterial, error: materialError } = await supabase.from('booking_materials').insert({ owner_id:user.id, booking_id:job.id, inventory_item_id:item.id, item_name:item.name, quantity, unit_cost:Number(item.purchase_cost || 0), unit_price:Number(item.selling_price || 0), customer_charge:charge, notes:material.charge_customer ? 'Charged to customer' : 'Used on job; no additional customer charge' }).select().single();
    if (materialError) { await supabase.from('inventory_items').update({ quantity_on_hand:currentStock }).eq('id',item.id); setNotice('The material record could not be saved. Inventory stock was restored. Please try again.'); return false; }
    const nextPrice = Number(job.price || 0) + charge;
    const { error: bookingError } = await supabase.from('bookings').update({ final_price:nextPrice }).eq('id',job.id);
    if (bookingError) { await supabase.from('booking_materials').delete().eq('id',savedMaterial.id); await supabase.from('inventory_items').update({ quantity_on_hand:currentStock }).eq('id',item.id); setNotice('The job total could not be updated. The material entry was rolled back; please try again.'); return false; }
    setInventoryItems(current => current.map(entry => entry.id === updatedStock.id ? updatedStock : entry));
    setBookingMaterials(current => [savedMaterial,...current]);
    setJobs(current => current.map(entry => entry.id === job.id ? {...entry,price:nextPrice} : entry));
    setNotice(charge > 0 ? `${item.name} added to the job. Customer total increased by ${charge.toFixed(2)}.` : `${item.name} recorded as included in the job. Inventory and COGS updated.`);
    setTimeout(() => setNotice(''),3500); return true;
  }

  async function changeBookingMaterial(materialId, action, changes = {}) {
    const material = bookingMaterials.find(entry => entry.id === materialId);
    if(material?.filter_history_id){setNotice('Edit or undo this linked material in The Great Filter Hunt.');return false;}
    if (!material) { setNotice('That material entry could not be found. Refresh the booking and try again.'); return false; }
    const job = jobs.find(entry => entry.id === material.booking_id);
    const item = inventoryItems.find(entry => entry.id === material.inventory_item_id);
    if (!job || (material.inventory_item_id && !item)) { setNotice('The linked job or inventory item could not be found.'); return false; }
    const oldQuantity = Number(material.quantity || 0);
    const oldCharge = Number(material.customer_charge || 0);
    const removing = action === 'remove';
    const nextQuantity = removing ? 0 : Number(changes.quantity);
    if (!removing && (!Number.isFinite(nextQuantity) || nextQuantity <= 0)) { setNotice('Enter a valid quantity greater than zero.'); return false; }
    const nextCharge = removing || material.notes==='Customer supplied' || !changes.charge_customer ? 0 : Number(material.unit_price || 0) * nextQuantity;
    const currentStock = Number(item?.quantity_on_hand || 0);
    const stockDelta = oldQuantity - nextQuantity;
    const nextStock = currentStock + stockDelta;
    if (item && nextStock < 0) { setNotice(`Only ${currentStock} ${item.name} available to increase this material quantity.`); return false; }
    const nextPrice = Number(job.price || 0) + (nextCharge - oldCharge);
    const originalRow = {...material};
    let materialResult;
    if (removing) materialResult = await supabase.from('booking_materials').delete().eq('id',materialId);
    else materialResult = await supabase.from('booking_materials').update({quantity:nextQuantity,customer_charge:nextCharge,notes:['Customer supplied','Purchased for job'].includes(material.notes)?material.notes:nextCharge > 0 ? 'Charged to customer' : 'Used on job; no additional customer charge'}).eq('id',materialId).select().single();
    if (materialResult.error) { setNotice('The material entry could not be changed. Please try again.'); return false; }
    const {error: bookingError} = nextCharge===oldCharge?{error:null}:await supabase.from('bookings').update({final_price:nextPrice}).eq('id',job.id);
    if (bookingError) {
      if (removing) await supabase.from('booking_materials').insert(originalRow);
      else await supabase.from('booking_materials').update({quantity:oldQuantity,customer_charge:oldCharge,notes:originalRow.notes}).eq('id',materialId);
      setNotice('The job total could not be updated. The material change was rolled back.'); return false;
    }
    let updatedStock = item;
    if (item && stockDelta !== 0) {
      const stockQuery = supabase.from('inventory_items').update({quantity_on_hand:nextStock,updated_at:new Date().toISOString()}).eq('id',item.id);
      const {data,error} = stockDelta < 0 ? await stockQuery.gte('quantity_on_hand',-stockDelta).select().maybeSingle() : await stockQuery.select().single();
      if (error || !data) {
        await supabase.from('bookings').update({final_price:Number(job.price || 0)}).eq('id',job.id);
        if (removing) await supabase.from('booking_materials').insert(originalRow);
        else await supabase.from('booking_materials').update({quantity:oldQuantity,customer_charge:oldCharge,notes:originalRow.notes}).eq('id',materialId);
        setNotice('Inventory could not be updated. The material change was rolled back; refresh and try again.'); return false;
      }
      updatedStock = data;
    }
    if (updatedStock) setInventoryItems(current => current.map(entry => entry.id === updatedStock.id ? updatedStock : entry));
    setBookingMaterials(current => removing ? current.filter(entry => entry.id !== materialId) : current.map(entry => entry.id === materialId ? materialResult.data : entry));
    setJobs(current => current.map(entry => entry.id === job.id ? {...entry,price:nextPrice} : entry));
    setNotice(removing ? 'Material removed and job total adjusted.' : 'Material updated and job total adjusted.');
    setTimeout(() => setNotice(''),3500); return true;
  }

  async function replyToBookingMessage(original, text) {
    const cleanMessage = String(text || '').trim();
    if (!cleanMessage) { setNotice('Enter a reply before sending.'); return false; }
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before replying.'); return false; }
    const { data, error } = await supabase.from('booking_messages').insert({
      booking_id: original.booking_id,
      proposal_id: original.proposal_id,
      owner_id: user.id,
      sender: 'owner',
      message_type: 'owner_reply',
      message: cleanMessage,
      status: 'replied'
    }).select().single();
    if (error) { setNotice('We could not send that reply. Please try again.'); return false; }
    const { error: updateError } = await supabase.from('booking_messages').update({ status: 'replied' }).eq('id', original.id);
    if (updateError) setNotice('Your reply was saved, but the original message status could not be updated.');
    setBookingMessages(current => [...current.map(item => item.id === original.id ? { ...item, status: 'replied' } : item), data].sort((a,b) => String(a.created_at).localeCompare(String(b.created_at))));
    if (!updateError) setNotice('Reply saved to the conversation.');
    setTimeout(() => setNotice(''), 3000);
    return true;
  }


  async function replyToAppointmentRequest(request,text) {
    const message=String(text||'').trim();
    if(!message||message.length>3000)return false;
    const {data:{user},error:userError}=await supabase.auth.getUser();
    if(userError||!user||request.owner_id!==user.id){setNotice('Please sign in again before replying.');return false;}
    const {data,error}=await supabase.from('booking_messages').insert({
      booking_id:request.booking_id,
      proposal_id:null,
      owner_id:user.id,
      sender:'owner',
      message_type:'owner_reply',
      message,
      status:'replied'
    }).select().single();
    if(error){setNotice('Could not save the request reply. Please try again.');return false;}
    setBookingMessages(current=>[...current,data].sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))));
    if(request.status==='new')await reviewAppointmentRequest(request.id,'reviewed');
    setNotice('Reply saved to the customer conversation. The booking is unchanged.');
    setTimeout(()=>setNotice(''),3000);
    return true;
  }

  async function saveExpense(expense) {
    if(expense.booking_id&&jobs.some(job=>job.id===expense.booking_id&&job.archivedAt)){setNotice('Restore the archived work card before adding an expense.');return false;}
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before saving an expense.'); return false; }
    let receiptPath = null;
    if (expense.receipt_file) {
      const file = expense.receipt_file;
      if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) { setNotice('Please choose an image no larger than 8 MB.'); return false; }
      const extension = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      receiptPath = `${crypto.randomUUID()}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('booking-photos').upload(receiptPath, file, {contentType:file.type, upsert:false});
      if (uploadError) { setNotice('We could not upload that receipt. Please try again.'); return false; }
    }
    const payload = { owner_id: user.id, booking_id: expense.booking_id || null, amount: Number(expense.amount), expense_date: expense.expense_date, category: expense.category, description: expense.description.trim() || null, receipt_path: receiptPath };
    const { data, error } = await supabase.from('business_expenses').insert(payload).select().single();
    if (error) {
      if (receiptPath) await supabase.storage.from('booking-photos').remove([receiptPath]);
      setNotice('We could not save that expense. Please try again.');
      return false;
    }
    let receiptUrl = '';
    if (receiptPath) {
      const { data: signed } = await supabase.storage.from('booking-photos').createSignedUrl(receiptPath, 3600);
      receiptUrl = signed?.signedUrl || '';
    }
    setExpenses(current => [{...data, receiptUrl}, ...current]);
    setNotice('Expense saved.');
    setTimeout(() => setNotice(''), 2600);
    return true;
  }

  async function saveTip(tip) {
    const job = jobs.find(item => item.id === tip.booking_id);
    const amount = Number(tip.amount);
    if (!job || !Number.isFinite(amount) || amount <= 0) { setNotice('Enter a tip amount greater than zero.'); return false; }
    if (tip.tip_type === 'Retained refund' && amount > Number(job.price || 0)) { setNotice('A retained refund cannot be more than the current job total.'); return false; }
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before saving a tip.'); return false; }
    const payload = { owner_id: user.id, booking_id: job.id, amount, tip_method: tip.tip_method, tip_type: tip.tip_type, tip_date: tip.tip_date };
    const { data, error } = await supabase.from('business_tips').insert(payload).select().single();
    if (error) { setNotice('We could not save that tip. Please try again.'); return false; }
    if (tip.tip_type === 'Retained refund') {
      const newPrice = Math.max(0, Number(job.price || 0) - amount);
      const { error: bookingError } = await supabase.from('bookings').update({ final_price: newPrice }).eq('id', job.id);
      if (bookingError) {
        await supabase.from('business_tips').delete().eq('id', data.id);
        setNotice('The tip was not saved because we could not adjust the job total. Please try again.');
        return false;
      }
      setJobs(current => current.map(item => item.id === job.id ? { ...item, price: newPrice } : item));
    }
    setTips(current => [data, ...current].sort((a,b) => String(b.tip_date).localeCompare(String(a.tip_date))));
    setNotice(tip.tip_type === 'Retained refund' ? 'Retained refund saved as a tip and job total adjusted.' : 'Tip saved.');
    setTimeout(() => setNotice(''), 3200);
    return true;
  }

  async function deleteExpense(id) {
    const expense = expenses.find(item => item.id === id);
    if(expense?.booking_id&&jobs.some(job=>job.id===expense.booking_id&&job.archivedAt)){setNotice('Restore the archived work card before changing its expenses.');return;}
    if (!window.confirm('Delete this expense?')) return;
    const { error } = await supabase.from('business_expenses').delete().eq('id', id);
    if (error) { setNotice('We could not delete that expense. Please try again.'); return; }
    if (expense?.receipt_path) await supabase.storage.from('booking-photos').remove([expense.receipt_path]);
    setExpenses(current => current.filter(item => item.id !== id));
    setNotice('Expense deleted.');
    setTimeout(() => setNotice(''), 2600);
  }

  const saveJobs = (next) => setJobs(next);
  const activeJobs = jobs.filter(job=>!job.archivedAt);
  const archivedIds = new Set(jobs.filter(job=>job.archivedAt).map(job=>job.id));
  const activeAppointmentRequests = appointmentRequests.filter(request=>!archivedIds.has(request.booking_id));
  const activeBookingMessages = bookingMessages.filter(message=>!archivedIds.has(message.booking_id));
  const pending = activeJobs.filter(j => j.status === 'Needs approval').length;
  const today = scheduleEntries(activeJobs).filter(j => j.date === 'Today' && !['Declined','Completed'].includes(j.status)).length;

  const businessPages = [
    { name: 'Business Overview', label: 'Overview', icon: CircleDollarSign },
    { name: 'Payments', label: 'Payments', icon: CircleDollarSign },
    { name: 'Mileage', label: 'Mileage', icon: Route },
    { name: 'Expenses', label: 'Expenses', icon: ClipboardList },
    { name: 'Inventory', label: 'Inventory', icon: Package },
    { name: 'Equipment Catalog', label: 'Equipment catalog', icon: Wrench },
    { name: 'Tips', label: 'Tips', icon: CircleDollarSign }
  ];
  const nav = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Bookings', icon: CalendarDays },
    { name: 'Customers', icon: Users },
    { name: 'Messages', icon: MessageSquare },
    { name: 'Calendar', icon: CalendarCheck },
    { name: 'Services', icon: Wrench },
    { name: 'Settings', icon: Settings }
  ];

  async function removeWorkCard(job, reason, details) {
    if(reason!=='other'&&bookingMaterials.some(m=>m.booking_id===job.id&&m.filter_history_id))throw new Error('Undo linked filter services in The Great Filter Hunt before permanently removing this work card. You can archive it instead.');
    const { data, error } = await supabase.rpc('remove_work_card', {
      p_booking_id: job.id,
      p_reason: reason,
      p_details: String(details || '').trim() || null
    });
    if (error) throw new Error(error.message || 'The work card could not be removed.');
    if (!data?.success || data.deleted_booking_id !== job.id || (reason === 'replacement') !== Boolean(data.replacement_booking_id) || (reason === 'other') !== Boolean(data.archived)) {
      throw new Error('Could not confirm the result. Refresh your bookings and check the deletion history before trying again.');
    }
    // Remount the owner view to reload bookings, messages, payments, tips, expenses,
    // materials and inventory from the database after the atomic operation commits.
    onWorkCardRemoved(data);
  }

  async function restoreWorkCard(job) {
    const {data,error}=await supabase.rpc('restore_work_card',{p_booking_id:job.id});
    if(error)throw new Error(error.message||'The work card could not be restored.');
    if(!data?.success||data.restored_booking_id!==job.id)throw new Error('Could not confirm restoration. Refresh bookings and check the history before retrying.');
    onWorkCardRemoved(data);
  }

  async function changeStatus(id, status, completedMiles) {
    const job=jobs.find(j=>j.id===id);
    if(status==='Approved' && job && !job.businessCustomerId){setApprovalJob(job);return false;}
    const changes = { status };
    if(status==='Completed' && job?.visits?.some(v=>!v.completed)){setNotice('Complete every visit before completing the work card.');return false;}
    if (status === 'Completed' && completedMiles !== undefined && !job?.visits?.length) {
      if (!validMileage(completedMiles)) { setNotice('Enter valid total business miles.'); return false; }
      changes.business_miles = roundMileage(completedMiles);
    }
    const { error } = await supabase.from('bookings').update(changes).eq('id', id).select('id').single();
    if (error) {
      setNotice('We could not update that booking. Please try again.');
      return false;
    }
    setJobs(current => current.map(j => j.id === id ? { ...j, status, ...(changes.business_miles !== undefined ? {businessMiles: changes.business_miles} : {}) } : j));
    setNotice(status === 'Approved' ? 'Booking approved.' : status === 'Completed' ? (changes.business_miles !== undefined ? 'Job completed and mileage recorded.' : 'Job marked as completed.') : 'Booking declined.');
    setTimeout(() => setNotice(''), 2600);
    return true;
  }

  async function updatePayment(payment) {
    const job = jobs.find(item => item.id === payment.booking_id);
    const amount = Number(payment.amount);
    if (!job || !Number.isFinite(amount) || amount <= 0 || !payment.payment_date) { setNotice('Enter a payment amount and date.'); return false; }
    const currentPaid = Math.max(0, Number(job.amountPaid || 0));
    const remaining = Math.max(0, Number(job.price || 0) - currentPaid);
    if (amount > remaining) { setNotice('That payment is more than the remaining balance.'); return false; }
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before recording a payment.'); return false; }
    const payload = { owner_id: user.id, booking_id: job.id, amount, payment_method: payment.payment_method || 'Other', payment_date: payment.payment_date, is_historical: false, notes: payment.notes || null };
    const { data, error } = await supabase.from('business_payments').insert(payload).select().single();
    if (error) { setNotice('We could not save that payment. Please try again.'); return false; }
    const updatedPaid = currentPaid + amount;
    const { error: bookingError } = await supabase.from('bookings').update({ amount_paid: updatedPaid }).eq('id', job.id);
    if (bookingError) {
      await supabase.from('business_payments').delete().eq('id', data.id);
      setNotice('The payment was not recorded because the booking balance could not be updated. Please try again.');
      return false;
    }
    setPayments(current => [data, ...current].sort((a,b) => String(b.payment_date || '').localeCompare(String(a.payment_date || '')) || String(b.created_at || '').localeCompare(String(a.created_at || ''))));
    setJobs(current => current.map(item => item.id === job.id ? { ...item, amountPaid: updatedPaid } : item));
    setNotice('Payment recorded.');
    setTimeout(() => setNotice(''), 2600);
    return true;
  }

  async function manageVisit(job, id, action, fields={}) {
    const {data,error}=await supabase.rpc('manage_booking_visit',{p_booking_id:job.id,p_visit_id:id,p_action:action,p_label:fields.label??null,p_date:fields.date||null,p_time:fields.time||null,p_minutes:fields.minutes===''||fields.minutes==null?null:Number(fields.minutes),p_miles:fields.miles===''||fields.miles==null?null:Number(fields.miles),p_completed:Boolean(fields.completed)});
    if(error) throw new Error(error.message||'Could not save visit.');
    if(!Array.isArray(data?.visits)) throw new Error('Could not confirm visit. Refresh and check before retrying.');
    setJobs(current=>current.map(j=>j.id===job.id?{...j,visits:data.visits,businessMiles:Number(data.business_miles)}:j));
  }
  async function updateMileage(id, miles, mode = 'actual') {
    const job = jobs.find(item => item.id === id);
    if (!job) return false;
    const estimate = mode === 'estimate';
    if(!estimate && job.visits?.length){setNotice('Record mileage on individual visits in the work card.');return false;}
    const clearing = estimate && miles === null;
    if (!clearing && (!validMileage(miles) || (estimate && Number(miles) > 500000))) {
      setNotice('Enter a valid mileage amount.'); return false;
    }
    const value = clearing ? null : roundMileage(miles);
    const changes = estimate ? { estimated_one_way_miles: value } : { business_miles: value };
    const { error } = await supabase.from('bookings').update(changes).eq('id', id).select('id').single();
    if (error) { setNotice('We could not save those miles. Please try again.'); return false; }
    setJobs(current => current.map(item => item.id === id ? { ...item, ...(estimate ? { estimatedOneWayMiles: value } : { businessMiles: value }) } : item));
    setNotice(estimate ? (clearing ? 'Mileage estimate cleared.' : 'Round-trip mileage estimate saved.') : 'Business mileage saved.');
    setTimeout(() => setNotice(''), 2600);
    return true;
  }

  async function completeBooking(id, message, completedMiles) {
    const job = jobs.find(item => item.id === id);
    if (!job || job.status !== 'Approved') return false;
    const saved = await changeStatus(id, 'Completed', completedMiles);
    if (saved && job && job.phone) {
      const phone = String(job.phone).replace(/[^+\d]/g, '');
      window.location.href = 'sms:' + phone + '?&body=' + encodeURIComponent(message);
    } else if (saved) {
      setNotice('Job marked completed. No customer phone number is saved for texting.');
    }
    return saved;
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

  async function createProposal(job, details) {
    const reschedule=job.status==='Approved';
    const proposalMessage=String(details.proposalMessage || '').trim();
    if(proposalMessage.length>1000){setNotice('Please keep your proposal message to 1,000 characters or less.');return;}
    if(reschedule && (details.date===job.rawDate && details.time===job.rawTime)){setNotice('Choose a different appointment date or time.');return;}
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      setNotice('Please sign in again before sending a revised booking.');
      return;
    }
    const token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    const tokenBytes = new TextEncoder().encode(token);
    const hashBuffer = await crypto.subtle.digest('SHA-256', tokenBytes);
    const tokenHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    const { data: savedProposal, error } = await supabase.from('booking_proposals').insert({
      booking_id: job.id,
      owner_id: user.id,
      proposal_type: reschedule?'reschedule':'booking',
      ...(reschedule?{original_date:job.rawDate,original_time:job.rawTime}:{}),
      proposed_date: details.date,
      proposed_time: details.time,
      proposed_duration: details.duration,
      proposed_price: Number(details.price),
      proposed_notes: details.notes.trim() || null,
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    }).select('id').single();
    if (error) {
      console.error('Booking proposal insert failed:', error);
      setNotice(`Proposal save failed: ${error.message || 'Unknown database error'}${error.code ? ` (code ${error.code})` : ''}`);
      return;
    }
    const { error: bookingError } = reschedule?{error:null}:await supabase.from('bookings')
      .update({ status: 'Awaiting customer approval' }).eq('id', job.id);
    if (bookingError) {
      setNotice('The proposal was saved, but the booking status could not be updated. Please refresh.');
      return;
    }
    let noteSaveFailed = false;
    if (proposalMessage) {
      const { data: savedNote, error: noteError } = await supabase.from('booking_messages').insert({
        booking_id: job.id,
        proposal_id: savedProposal.id,
        owner_id: user.id,
        sender: 'owner',
        message_type: 'owner_reply',
        message: proposalMessage,
        status: 'replied'
      }).select().single();
      noteSaveFailed = Boolean(noteError);
      if (!noteError && savedNote) setBookingMessages(current => [...current, savedNote].sort((a,b) => String(a.created_at).localeCompare(String(b.created_at))));
    }
    const approvalLink = `${window.location.origin}${window.location.pathname}?proposal=1&token=${encodeURIComponent(token)}`;
    const greeting = `Hi ${job.customer}, Dusty's Handy Services has proposed an update to your ${job.service} booking.`;
    const message = [greeting, proposalMessage, `Please review the proposal here: ${approvalLink}`].filter(Boolean).join('\n\n');
    setJobs(current => current.map(item => item.id === job.id ? {
      ...item, status: reschedule?'Approved':'Awaiting customer approval', proposalType:reschedule?'reschedule':'booking', proposalStatus: 'awaiting_customer', proposalResponse: null,
      ...(!reschedule?{rawDate: details.date, rawTime: details.time, date: formatBookingDate(details.date), time: formatBookingTime(details.time),
      duration: details.duration === 'quote' ? '' : Number(details.duration), price: Number(details.price), notes: details.notes}:{})
    } : item));
    setProposalJob(null);
    setNotice(noteSaveFailed ? 'Proposal created. Your note is included in the text, but could not be saved to the online conversation.' : 'Revised proposal created. Messages will open with the proposal link ready to send.');
    window.location.href = `sms:${String(job.phone || '').replace(/[^+\d]/g, '')}?&body=${encodeURIComponent(message)}`;
  }

  async function addBooking(data) {
    const { data: row, error } = await supabase.from('bookings').insert({
      customer: data.customer.trim(),
      phone: data.phone.trim() || '',
      email: data.email?.trim() || null,
      ...(data.businessCustomerId ? {business_customer_id:data.businessCustomerId,contact_preferences:data.contactPreferences||[]} : {}),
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
      return false;
    }
    const job = mapDatabaseBooking(row);
    if (job.photoPaths.length) {
      const { data: signed } = await supabase.storage.from('booking-photos').createSignedUrls(job.photoPaths, 3600);
      job.photoUrls = (signed || []).filter(item => item.signedUrl).map(item => item.signedUrl);
    }
    setJobs(current=>[job,...current]);
    const afterCreate=filterBookingDone.current;filterBookingDone.current=null;
    setShowForm(false);
    setBookingCustomer(null);
    if(data.businessCustomerId){setSelectedCustomer(data.businessCustomerId);setCustomerWorkCard(null);setPage('Customers');}else setPage('Bookings');
    if(afterCreate)afterCreate(job);
    setNotice('Booking added to your schedule.');
    setTimeout(() => setNotice(''), 2600);
  }

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div>
      <div className="side-label">WORKSPACE</div>
      <nav>
        {nav.map(item => <button key={item.name} className={page === item.name ? 'nav-item active' : 'nav-item'} onClick={() => { setPage(item.name); setMenuOpen(false); }}><item.icon size={18}/>{item.name}{item.name === 'Bookings' && pending > 0 && <b className="nav-count">{pending}</b>}</button>)}
        <button type="button" className={businessPages.some(item => item.name === page) ? 'nav-item business-nav active' : 'nav-item business-nav'} aria-expanded={businessMenuOpen} onClick={() => setBusinessMenuOpen(open => !open)}>
          <CircleDollarSign size={18}/><span>Business</span><ChevronDown className={businessMenuOpen ? 'business-chevron expanded' : 'business-chevron'} size={16}/>
        </button>
        {businessMenuOpen && <div className="business-subnav">{businessPages.map(item => <button key={item.name} className={page === item.name ? 'nav-item subnav-item active' : 'nav-item subnav-item'} onClick={() => { setPage(item.name); setMenuOpen(false); }}><item.icon size={16}/>{item.label}</button>)}</div>}
      </nav>
      <div className="sidebar-bottom"><div className="profile"><div className="avatar">D</div><div><strong>Business owner</strong><span>Dusty's Handy Services</span></div></div><div className="side-foot">Your business, organized.</div><button className="logout-button" onClick={onSignOut}>Sign out</button></div>
    </aside>
    {menuOpen && <button className="scrim" onClick={() => setMenuOpen(false)} aria-label="Close menu"/>}
    <main className="main">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu"><Menu/></button><div className="crumb">Workspace <ChevronRight size={14}/> <strong>{page}</strong></div><div className="top-actions"><a className="customer-preview-link" href="?book">Customer page</a><span className="today-label">OWNER VIEW</span><button className="primary small" onClick={() => setShowForm(true)}><Plus size={16}/> New booking</button></div></header>
      <div className="content">
        {notice && <div className="notice">{notice}</div>}
        {page === 'Dashboard' && <Dashboard appointmentRequests={activeAppointmentRequests} jobs={activeJobs} pending={pending} today={today} loading={loadingBookings} messages={activeBookingMessages} inventoryItems={inventoryItems} onPage={setPage} onFilter={value => { setBookingFilter(value); setSelectedBookingId(null); setPage('Bookings'); }} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} onNew={() => setShowForm(true)} onStatus={changeStatus} onAdjust={applyAdjustment} onPropose={setProposalJob}/>}
        {page === 'Business Overview' && <BusinessOverview jobs={jobs} payments={payments} tips={tips} expenses={expenses} materials={bookingMaterials} inventoryItems={inventoryItems} loading={loadingBookings || loadingPayments || loadingTips || loadingExpenses || loadingMaterials || loadingInventory}/>}
        {page === 'Bookings' && <Bookings onVisit={manageVisit} jobs={jobs} loading={loadingBookings} recordsLoading={loadingMaterials||loadingPayments||loadingTips||loadingExpenses} initialHistory={Boolean(workCardResult?.archived)} initialFilter={bookingFilter} selectedBookingId={selectedBookingId} onSelectBooking={setSelectedBookingId} onRemoveWorkCard={removeWorkCard} onRestoreWorkCard={restoreWorkCard} onStatus={changeStatus} onPayment={updatePayment} onMileage={updateMileage} onSaveExpense={saveExpense} expenses={expenses} tips={tips} payments={payments} onSaveTip={saveTip} onComplete={completeBooking} onNew={() => setShowForm(true)} onAdjust={applyAdjustment} onPropose={setProposalJob} inventoryItems={inventoryItems} materials={bookingMaterials} onAddMaterial={addBookingMaterial} onChangeMaterial={changeBookingMaterial} onFilterAccounting={refreshFilterAccounting}/>}
        {page === 'Messages' && <MessagesPage appointmentRequests={activeAppointmentRequests} requestError={requestError} onReviewRequest={reviewAppointmentRequest} onReplyRequest={replyToAppointmentRequest} onRefresh={()=>setCommunicationRefresh(v=>v+1)} onPropose={setProposalJob} messages={activeBookingMessages} jobs={activeJobs} loading={loadingMessages} onReply={replyToBookingMessage} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Customers' && (customerWorkCard && jobs.some(j=>j.id===customerWorkCard) ? <BookingDetails onVisit={manageVisit} job={jobs.find(j=>j.id===customerWorkCard)} backLabel="Back to customer" onBack={()=>setCustomerWorkCard(null)} recordsLoading={loadingMaterials||loadingPayments||loadingTips||loadingExpenses} onRemoveWorkCard={removeWorkCard} onRestoreWorkCard={restoreWorkCard} onStatus={changeStatus} onPayment={updatePayment} onMileage={updateMileage} onSaveExpense={saveExpense} expenses={expenses} tips={tips} payments={payments} onSaveTip={saveTip} onComplete={completeBooking} onPropose={setProposalJob} inventoryItems={inventoryItems} materials={bookingMaterials} onAddMaterial={addBookingMaterial} onChangeMaterial={changeBookingMaterial} onFilterAccounting={refreshFilterAccounting}/> : <CustomersPage jobs={jobs} loading={loadingBookings} selected={selectedCustomer} setSelected={setSelectedCustomer} onView={setCustomerWorkCard} onNewBooking={(c,onCreated)=>{filterBookingDone.current=onCreated||null;setBookingCustomer(c);setShowForm(true);}} inventoryItems={inventoryItems} materials={bookingMaterials} onFilterAccounting={refreshFilterAccounting}/>)}
        {page === 'Calendar' && <CalendarPage jobs={scheduleEntries(activeJobs)} loading={loadingBookings} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Payments' && <PaymentsPage jobs={jobs} payments={payments} loading={loadingBookings} loadingPayments={loadingPayments} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Mileage' && <MileagePage jobs={jobs} loading={loadingBookings} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Expenses' && <ExpensesPage expenses={expenses} jobs={jobs} loading={loadingExpenses} onSave={saveExpense} onDelete={deleteExpense}/ >}
        {page === 'Equipment Catalog' && <EquipmentCatalogPage inventoryItems={inventoryItems} loadingInventory={loadingInventory} onSaveInventory={saveInventoryItem} onUpdateInventoryPricing={updateInventoryPricing}/>}
        {page === 'Inventory' && <InventoryPage items={inventoryItems} loading={loadingInventory} purchases={inventoryPurchases} loadingPurchases={loadingInventoryPurchases} adjustments={inventoryAdjustments} loadingAdjustments={loadingInventoryAdjustments} materials={bookingMaterials} loadingMaterials={loadingMaterials} jobs={jobs} onSave={saveInventoryItem} onUpdateInventoryPricing={updateInventoryPricing} onRecordPurchase={recordInventoryPurchase} onRecordAdjustment={recordInventoryAdjustment}/>}
         {page === 'Tips' && <TipsPage tips={tips} jobs={jobs} loading={loadingTips} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Services' && <Services items={serviceItems} loading={loadingServices} onSave={saveService} onToggle={toggleService} onDelete={deleteService}/ >}
        {page === 'Settings' && <SettingsPage/>}
      </div>
    </main>
    {showForm && <BookingModal customerProfile={bookingCustomer} onClose={() => {filterBookingDone.current=null;setShowForm(false);setBookingCustomer(null);}} onSave={addBooking}/>}
    {approvalJob && <CustomerApprovalModal job={approvalJob} onClose={()=>setApprovalJob(null)} onSaved={(customerId,warning)=>{setJobs(current=>current.map(j=>j.id===approvalJob.id?{...j,status:'Approved',businessCustomerId:customerId}:j));setApprovalJob(null);setNotice(warning||'Booking approved and customer linked.');}}/>}
    {proposalJob && proposalJob.status!=='Approved' && !proposalJob.businessCustomerId && <CustomerApprovalModal job={proposalJob} linkOnly onClose={()=>setProposalJob(null)} onSaved={(customerId,warning)=>{setJobs(current=>current.map(j=>j.id===proposalJob.id?{...j,businessCustomerId:customerId}:j));setProposalJob(current=>({...current,businessCustomerId:customerId}));if(warning)setNotice(warning);}}/>}
    {proposalJob && (proposalJob.businessCustomerId || proposalJob.status==='Approved') && <ProposalModal job={proposalJob} materialCharge={materialsReady ? bookingMaterials.filter(entry=>entry.booking_id===proposalJob.id).reduce((sum,entry)=>sum+Number(entry.customer_charge||0),0) : null} onClose={() => setProposalJob(null)} onSend={details => createProposal(proposalJob, details)}/>}
  </div>;
}

function MessagesPage({ appointmentRequests=[], requestError, onReviewRequest, onReplyRequest, onRefresh, onPropose, messages, jobs, loading, onReply, onView }) {
  const [drafts, setDrafts] = useState({});
  const [sending, setSending] = useState('');
  const formatStamp = value => new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  const threads = new Map();
  messages.forEach(item => {
    const key = item.proposal_id || item.booking_id;
    if (!threads.has(key)) threads.set(key, []);
    threads.get(key).push(item);
  });
  const threadList = Array.from(threads.entries()).map(([key, items]) => ({ key, items: items.sort((a,b) => String(a.created_at).localeCompare(String(b.created_at))) }))
    .filter(thread => thread.items.some(item => item.sender === 'customer' || (item.sender==='owner'&&!item.proposal_id)))
    .sort((a,b) => String(b.items[b.items.length - 1].created_at).localeCompare(String(a.items[a.items.length - 1].created_at)));
  const [textReady,setTextReady]=useState({});
  const send = async (item,job=null,isRequest=false) => {
    const message=(drafts[item.id]||'').trim();
    if(!message||sending)return;
    setSending(item.id);
    try {
      const ok=await (isRequest?onReplyRequest(item,message):onReply(item,message));
      if(ok){
        setDrafts(current=>({...current,[item.id]:''}));
        if(job?.phone){
          const url='sms:'+String(job.phone).replace(/[^+0-9]/g,'')+'?&body='+encodeURIComponent(message);
          setTextReady(current=>({...current,[item.id]:url}));
          window.location.href=url;
        }
      }
    }finally{setSending('');}
  };
  return <>
    <PageHeading eyebrow="CUSTOMER COMMUNICATION" title="Messages" desc="Review customer feedback and keep proposal conversations together."/>
    <section className="panel" style={{marginBottom:16}}>
      <div className="panel-title"><div><h3>Appointment requests</h3><p>Changes are not applied automatically.</p></div><button className="text-button" type="button" onClick={onRefresh}>Refresh</button></div>
      {requestError&&<p role="alert">{requestError}</p>}{!appointmentRequests.length?<p>No appointment requests yet.</p>:appointmentRequests.map(request=>{
        const job=jobs.find(j=>j.id===request.booking_id);
        const title=customerRequestLabel(request.request_type);
        const canPropose=job&&request.status!=='resolved'&&((request.request_type==='reschedule'&&job.status==='Approved')||(['proposal','reschedule'].includes(request.request_type)&&['Needs approval','Awaiting customer approval','Awaiting customer'].includes(job.status)));
        return <div className="proposal-review" key={request.id}>
          <h3>{job?.customer||'Customer'} · {title}</h3>
          <p>{formatStamp(request.created_at)} · {request.status}</p>
          {request.requested_date&&<p><strong>Preferred appointment:</strong> {formatBookingDate(request.requested_date)} · {formatBookingTime(request.requested_time)}</p>}
          <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{request.message}</p>
          <div className="modal-actions" style={{flexWrap:'wrap'}}>
            <button className="secondary" disabled={!job} onClick={()=>onView(job.id)}>View booking</button>
            {canPropose&&<button className="primary" onClick={()=>onPropose(job)}>{job.status==='Approved'?'Propose new time':'Create revised proposal'}</button>}
            {request.status==='new'&&<button className="secondary" onClick={()=>onReviewRequest(request.id,'reviewed')}>Mark reviewed</button>}
            {request.status!=='resolved'&&<button className="secondary" onClick={()=>onReviewRequest(request.id,'resolved')}>Mark resolved</button>}
          </div>
          {job&&<><label style={{display:'block',marginTop:12}}>Reply to customer<textarea rows="2" maxLength={3000} value={drafts[request.id]||''} onChange={e=>setDrafts(current=>({...current,[request.id]:e.target.value}))} placeholder="Let your customer know the next step…"/></label>
          <div className="modal-actions" style={{flexWrap:'wrap'}}><button type="button" className="secondary" disabled={!!sending||!(drafts[request.id]||'').trim()} onClick={()=>send(request,null,true)}>{sending===request.id?'Saving…':'Save reply'}</button>{job.phone&&(!(job.contactPreferences||[]).length||job.contactPreferences.includes('Text message'))&&<button type="button" className="primary" disabled={!!sending||!(drafts[request.id]||'').trim()} onClick={()=>send(request,job,true)}>Save &amp; text customer</button>}</div>
          {textReady[request.id]&&<p><a href={textReady[request.id]}>Open saved reply in Messages again</a> · SMS delivery not verified.</p>}</>}
        </div>;
      })}
    </section>
    {loading ? <div className="empty">Loading customer messages…</div> : threadList.length ? <div className="payment-list">
      {threadList.map(thread => {
        const items = thread.items;
        const latestCustomerMessage = [...items].reverse().find(item => item.sender === 'customer');
        const anchor=latestCustomerMessage||items[items.length-1];
        const job = jobs.find(entry => entry.id === anchor.booking_id);
        return <section className="panel" key={thread.key} style={{marginBottom:16}}>
          <div className="panel-title"><div><h3>{job ? job.customer : 'Customer conversation'}</h3><p>{job ? job.service + ' · ' + (job.rawDate || job.date) : 'Booking details unavailable'} · {formatStamp(items[0].created_at)}</p></div><span className="service-mode">{!latestCustomerMessage?'Reply saved':latestCustomerMessage.status === 'new' ? 'New' : latestCustomerMessage.status === 'replied' ? 'Replied' : 'Reviewed'}</span></div>
          {items.map(item => <div className="proposal-review" key={item.id}><p><strong>{item.sender === 'owner' ? 'You' : 'Customer'} · {formatStamp(item.created_at)}</strong></p>{item.reason && <p><strong>Reason:</strong> {item.reason}</p>}<p>{item.message}</p></div>)}
          {latestCustomerMessage?<><label>Reply to customer<textarea rows="3" maxLength="3000" value={drafts[latestCustomerMessage.id] || ''} onChange={event => setDrafts(current => ({ ...current, [latestCustomerMessage.id]: event.target.value }))} placeholder="Write a clear, helpful reply…"/></label>
          <p><small>Preferred contact: {(job?.contactPreferences||[]).join(', ')||'Not specified'}. {job?.phone?'Texting opens Messages; you must tap Send.':'No phone number available for texting.'}</small></p>
          <div className="modal-actions" style={{flexWrap:'wrap'}}><button type="button" className="secondary" onClick={() => job && onView(job.id)} disabled={!job}>View booking</button><button type="button" className="secondary" onClick={() => send(latestCustomerMessage)} disabled={!!sending || !(drafts[latestCustomerMessage.id] || '').trim()}>{sending === latestCustomerMessage.id ? 'Saving…' : 'Save reply'}</button>{job?.phone&&(!(job.contactPreferences||[]).length||(job.contactPreferences||[]).includes('Text message'))&&<button type="button" className="primary" onClick={()=>send(latestCustomerMessage,job)} disabled={!!sending||!(drafts[latestCustomerMessage.id]||'').trim()}>Save &amp; text customer</button>}</div>
          {textReady[latestCustomerMessage.id]&&<p><a href={textReady[latestCustomerMessage.id]}>Open saved reply in Messages again</a> · Reply saved; SMS delivery not verified.</p>}</>:<button type="button" className="secondary" disabled={!job} onClick={()=>job&&onView(job.id)}>View booking</button>}
        </section>;
      })}
    </div> : <div className="empty"><MessageSquare size={24}/><strong>No customer messages yet</strong><span>Messages from customer accounts and proposal conversations will appear here.</span></div>}
  </>;
}

function BusinessOverview({ jobs, payments, tips, expenses, materials = [], inventoryItems = [], loading }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const isInPeriod = (value, period) => {
    if (!value) return false;
    const date = new Date(value + 'T00:00:00');
    return period === 'all' || (date.getFullYear() === year && (period === 'year' || date.getMonth() === month));
  };
  const total = (items, field, period, includeUndated) => items.filter(item => period === 'all' ? (includeUndated || Boolean(item[field])) : isInPeriod(item[field], period)).reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const earned = period => jobs.filter(job => job.status === 'Completed' && (period === 'all' || isInPeriod(job.rawDate, period))).reduce((sum, job) => sum + Number(job.price || 0), 0);
  const received = period => total(payments, 'payment_date', period, period === 'all');
  const tipIncome = period => total(tips, 'tip_date', period, false);
  const costs = period => total(expenses, 'expense_date', period, false);
  const materialInPeriod = period => materials.filter(item => period === 'all' || isInPeriod(String(item.created_at || '').slice(0,10), period));
  const productSales = period => materialInPeriod(period).reduce((sum,item) => sum + Number(item.customer_charge || 0), 0);
  const productCogs = period => materialInPeriod(period).filter(item => Number(item.customer_charge || 0) > 0).reduce((sum,item) => sum + Number(item.unit_cost || 0) * Number(item.quantity || 0), 0);
  const includedMaterialCost = period => materialInPeriod(period).filter(item => Number(item.customer_charge || 0) <= 0).reduce((sum,item) => sum + Number(item.unit_cost || 0) * Number(item.quantity || 0), 0);
  const totalMaterialCogs = period => productCogs(period) + includedMaterialCost(period);
  const directPurchaseCost = period => materialInPeriod(period).filter(item=>!item.inventory_item_id&&item.notes==='Purchased for job').reduce((sum,item)=>sum+Number(item.unit_cost||0)*Number(item.quantity||0),0);
  const productGrossProfit = period => productSales(period) - productCogs(period);
  const inventoryAtCost = inventoryItems.reduce((sum,item) => sum + Number(item.purchase_cost || 0) * Number(item.quantity_on_hand || 0), 0);
  const potentialInventorySales = inventoryItems.reduce((sum,item) => sum + Number(item.selling_price || 0) * Number(item.quantity_on_hand || 0), 0);
  const money = value => '$' + Number(value || 0).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
  const outstanding = jobs.filter(job => ['Approved','Completed'].includes(job.status)).reduce((sum, job) => sum + paymentAmounts(job).remaining, 0);
  const yearJobs = jobs.filter(job => job.rawDate && new Date(job.rawDate + 'T00:00:00').getFullYear() === year);
  const miles = yearJobs.reduce((sum, job) => sum + Number(job.businessMiles || 0), 0);
  const mileageEstimate = yearJobs.reduce((sum, job) => sum + Number(job.businessMiles || 0) * (job.rawDate < year + '-07-01' ? 0.725 : 0.76), 0);
  const periods = [{label:'This month',key:'month'},{label:String(year),key:'year'},{label:'All time',key:'all'}];
  return <>
    <PageHeading eyebrow="BUSINESS FINANCIALS" title="Business Overview" desc="See completed work, actual payments, tips, expenses, and outstanding balances separately."/>
    {loading ? <div className="empty">Loading business totals…</div> : <>
      {periods.map(period => {
        const rows = [
          {label:'Earned service income',value:earned(period.key),note:'Completed jobs by scheduled date'},
          {label:'Payments received',value:received(period.key),note:'Actual customer payments'},
          {label:'Tips',value:tipIncome(period.key),note:'Tracked separately'},
          {label:'Product sales',value:productSales(period.key),note:'Materials and products charged to customers'},
          {label:'Product COGS',value:productCogs(period.key),note:'Cost of products sold, including direct job purchases'},
          {label:'Product gross profit',value:productGrossProfit(period.key),note:'Product sales minus product COGS'},
          {label:'Included materials (job costs)',value:includedMaterialCost(period.key),note:'Materials used on jobs without an extra customer charge'},
          {label:'Total materials COGS',value:totalMaterialCogs(period.key),note:'Product COGS plus included job materials'},
          {label:'Direct job purchases',value:directPurchaseCost(period.key),note:'Identified purchase-and-use costs; already included in materials COGS'},
          {label:'Expenses',value:costs(period.key),note:'Recorded business costs'},
          {label:'Cash received less recorded expenses',value:received(period.key) + tipIncome(period.key) - costs(period.key),note:'Before separately tracked material costs and stock purchases'}
        ];
        return <section className="panel" key={period.key} style={{marginBottom:16}}>
          <div className="panel-title"><div><h3>{period.label}</h3><p>{period.key === 'all' ? 'All recorded activity, including historical payments without dates.' : 'Payments, tips, and expenses use their recorded dates; completed work uses the scheduled job date.'}</p></div></div>
          <div className="payment-summary-grid">{rows.map(row => <div className="payment-summary-card" key={row.label}><span>{row.label}</span><strong>{money(row.value)}</strong><small>{row.note}</small></div>)}</div>
        </section>;
      })}
      <section className="panel" style={{marginBottom:16}}>
        <div className="panel-title"><div><h3>Inventory value</h3><p>Current stock on hand, separate from earned income.</p></div></div>
        <div className="payment-summary-grid">
          <div className="payment-summary-card"><span>Inventory at cost</span><strong>{money(inventoryAtCost)}</strong><small>What current stock cost the business</small></div>
          <div className="payment-summary-card"><span>Potential sales value</span><strong>{money(potentialInventorySales)}</strong><small>Based on current customer prices</small></div>
        </div>
      </section>
      <div className="payment-summary-grid">
        <div className="payment-summary-card"><span>Outstanding balances</span><strong>{money(outstanding)}</strong><small>Approved and completed jobs</small></div>
        <div className="payment-summary-card"><span>Business miles this year</span><strong>{miles.toLocaleString('en-US',{maximumFractionDigits:1})} mi</strong><small>Recorded job mileage</small></div>
        <div className="payment-summary-card"><span>Estimated mileage deduction</span><strong>{money(mileageEstimate)}</strong><small>2026 IRS rates applied by trip date</small></div>
      </div>
      <small className="payment-help">Undated historical payments are included in all-time payments received, but not assigned to a month or year. Cash received less recorded expenses excludes separately tracked material costs and stock purchases; it is not total cash profit or taxable profit. The mileage estimate is separate and is not subtracted from cash profit; confirm eligibility and vehicle-expense method for tax filing.</small>
    </>}
  </>;
}

function ExpensesPage({ expenses, jobs, loading, onSave, onDelete }) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState('Materials');
  const [description, setDescription] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [bookingId, setBookingId] = useState('');
  const [saving, setSaving] = useState(false);
  const now = new Date();
  const thisMonth = expenses.filter(item => { const d = new Date(item.expense_date + 'T00:00:00'); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); }).reduce((sum,item) => sum + Number(item.amount || 0), 0);
  const thisYear = expenses.filter(item => new Date(item.expense_date + 'T00:00:00').getFullYear() === now.getFullYear()).reduce((sum,item) => sum + Number(item.amount || 0), 0);
  const allTime = expenses.reduce((sum,item) => sum + Number(item.amount || 0), 0);
  const submit = async event => {
    event.preventDefault();
    if (!Number(amount) || Number(amount) <= 0 || !date) return;
    setSaving(true);
    const ok = await onSave({ amount, expense_date: date, category, description, booking_id: bookingId, receipt_file: receiptFile });
    setSaving(false);
    if (ok) { setAmount(''); setDescription(''); setReceiptFile(null); setBookingId(''); setDate(new Date().toISOString().slice(0,10)); setCategory('Materials'); const input = document.getElementById('general-expense-receipt'); if (input) input.value = ''; }
  };
  return <>
    <PageHeading eyebrow="BUSINESS COSTS" title="Expenses" desc="Record job-related purchases and general business expenses."/>
    <div className="payment-summary-grid">
      <div className="payment-summary-card"><span>This month</span><strong>${thisMonth.toFixed(2)}</strong><small>Expenses this month</small></div>
      <div className="payment-summary-card"><span>This year</span><strong>${thisYear.toFixed(2)}</strong><small>Expenses in {now.getFullYear()}</small></div>
      <div className="payment-summary-card"><span>All-time total</span><strong>${allTime.toFixed(2)}</strong><small>All recorded expenses</small></div>
    </div>
    <form className="panel expense-form" onSubmit={submit}>
      <div className="panel-title"><div><h3>Add an expense</h3><p>Link it to a job or leave it as a general business expense.</p></div></div>
      <div className="form-grid">
        <label>Amount ($)<input type="number" min="0.01" step="0.01" required value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Example: 42.50"/></label>
        <label>Date<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label>
        <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{['Materials','Tools','Supplies','Fuel','Vehicle','Equipment','Other'].map(value=><option key={value}>{value}</option>)}</select></label>
        <label>Related job (optional)<select value={bookingId} onChange={e=>setBookingId(e.target.value)}><option value="">General business expense</option>{jobs.filter(job=>!job.archivedAt).map(job=><option key={job.id} value={job.id}>{job.customer} — {job.service}</option>)}</select></label>
      </div>
      <label>Description (optional)<input value={description} onChange={e=>setDescription(e.target.value)} placeholder="What was this purchase for?"/></label>
      <label className="payment-input-label">Receipt photo (optional)<input id="general-expense-receipt" type="file" accept="image/*" onChange={e=>setReceiptFile(e.target.files?.[0] || null)}/><small className="payment-help">Choose a photo or take a picture. Maximum 8 MB.</small></label>
      <button className="primary" type="submit" disabled={saving}>{saving ? 'Saving…' : <><Plus size={16}/> Save expense</>}</button>
    </form>
    <div className="section-head"><div><h2>Expense history</h2><p>All purchases, including general business costs.</p></div><span>{expenses.length} entries</span></div>
    {loading ? <div className="empty">Loading expenses…</div> : expenses.length ? <div className="payment-list">{expenses.map(item => {
      const job = jobs.find(entry => entry.id === item.booking_id);
      return <div className="payment-row expense-row" key={item.id}>
        <span className="payment-row-main"><strong>{item.category}</strong><small>{item.expense_date} · {job ? job.customer + ' — ' + job.service : 'General business expense'}</small>{item.description && <small>{item.description}</small>}{item.receiptUrl && <small><a href={item.receiptUrl} target="_blank" rel="noreferrer">View receipt</a></small>}</span>
        <span className="payment-row-balance"><strong>${Number(item.amount).toFixed(2)}</strong></span>
        {job?.archivedAt?<small className="payment-help">Archived job</small>:<button className="text-button" type="button" onClick={()=>onDelete(item.id)}>Delete</button>}
      </div>;
    })}</div> : <div className="empty"><strong>No expenses recorded yet</strong><span>Add your first purchase above.</span></div>}
  </>;
}


function PageHeading({eyebrow, title, desc, action}) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>;
}

function Dashboard({ appointmentRequests=[], jobs, pending, today, loading, messages=[], inventoryItems=[], onPage, onFilter, onView, onNew, onStatus, onAdjust, onPropose }) {
  const todayKey = (() => { const now = new Date(); return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-'); })();
  const activeJobs = scheduleEntries(jobs).filter(job => !['Declined','Completed'].includes(job.status) && job.rawDate);
  const scheduledToday = activeJobs.filter(job => job.rawDate === todayKey).sort((a,b) => String(a.rawTime||'').localeCompare(String(b.rawTime||'')));
  const upcoming = activeJobs.filter(job => job.rawDate > todayKey).sort((a,b) => (String(a.rawDate)+String(a.rawTime||'')).localeCompare(String(b.rawDate)+String(b.rawTime||''))).slice(0,4);
  const awaitingCustomer = jobs.filter(job => job.proposalStatus === 'awaiting_customer').length;
  const newMessages = messages.filter(message => message.sender === 'customer' && message.status === 'new').length;
  const lowStock = inventoryItems.filter(item => item.active !== false && Number(item.reorder_level||0) > 0 && Number(item.quantity_on_hand||0) <= Number(item.reorder_level||0));
  return <>
    <PageHeading eyebrow="YOUR BUSINESS AT A GLANCE" title="Good to see you." desc="Here's what's happening with Dusty's Handy Services." action={<button className="primary" onClick={onNew}><Plus size={17}/> Add booking</button>}/>
    <div className="welcome-strip"><div className="welcome-icon"><Hammer size={22}/></div><div><strong>Let's get to work.</strong><span>A quick look at today's work and anything that needs your attention.</span></div><span className="welcome-tag">OWNER VIEW</span></div>
    <div className="needs-attention"><div><strong>Needs attention</strong><span>{pending + awaitingCustomer + newMessages + appointmentRequests.filter(r=>r.status==='new').length} item(s) to review</span></div>
      <button className="text-button" onClick={() => onFilter('Needs approval')}>New requests ({pending}) <ArrowUpRight size={15}/></button>
      <button className="text-button" onClick={() => onFilter('Awaiting customer')}>Revised proposals ({awaitingCustomer}) <ArrowUpRight size={15}/></button>
      <button className="text-button" onClick={() => onPage('Messages')}>New messages ({newMessages}) <ArrowUpRight size={15}/></button><button className="text-button" onClick={()=>onPage('Messages')}>Appointment requests ({appointmentRequests.filter(r=>r.status==='new').length}) <ArrowUpRight size={15}/></button>
    </div>
    <div className="stats-grid">
      <Stat icon={CalendarCheck} label="Today's visits" value={today} note="On your schedule" onClick={() => onPage('Calendar')}/>
      <Stat icon={ClipboardList} label="Needs your approval" value={pending} note="Customer requests" alert={pending > 0} onClick={() => onFilter('Needs approval')}/>
      <Stat icon={Users} label="Total bookings" value={jobs.length} note="All work cards" onClick={() => onFilter('All')}/>
      <Stat icon={Package} label="Low-stock items" value={lowStock.length} note="Inventory reminders" alert={lowStock.length > 0} onClick={() => onPage('Inventory')}/>
    </div>
    <div className="dashboard-section">
      <div className="section-head"><div><h2>Today's schedule</h2><p>{scheduledToday.length ? 'Your jobs scheduled for today, in time order.' : 'No active jobs scheduled for today.'}</p></div><button className="text-button" onClick={() => onPage('Calendar')}>Open calendar <ArrowUpRight size={15}/></button></div>
      <div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : scheduledToday.length ? scheduledToday.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onView}/>) : <div className="empty"><CalendarDays size={23}/><strong>Nothing scheduled today</strong><span>New approved bookings will show up here.</span></div>}</div>
    </div>
    <div className="dashboard-section">
      <div className="section-head"><div><h2>Coming up</h2><p>Your next scheduled jobs, in date order.</p></div><button className="text-button" onClick={() => onPage('Bookings')}>View all <ArrowUpRight size={15}/></button></div>
      <div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : upcoming.length ? upcoming.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onView}/>) : <div className="empty"><CalendarCheck size={23}/><strong>No upcoming jobs on the calendar</strong><span>Future bookings will appear here once scheduled.</span></div>}</div>
    </div>
    <div className="panel quick-panel dashboard-quick-panel"><div className="panel-title"><div><h3>Quick actions</h3><p>Common things you'll do</p></div></div><button className="quick-action" onClick={onNew}><span className="quick-icon"><Plus/></span><span><b>Create a booking</b><small>Add a customer appointment</small></span><ChevronRight/></button><button className="quick-action" onClick={() => onPage('Services')}><span className="quick-icon"><Wrench/></span><span><b>Manage services</b><small>Set what customers can book</small></span><ChevronRight/></button><button className="quick-action" onClick={() => onPage('Inventory')}><span className="quick-icon"><Package/></span><span><b>Check inventory</b><small>{lowStock.length ? lowStock.length+' item(s) at or below restock level' : 'Review products and stock levels'}</small></span><ChevronRight/></button></div>
  </>;
}

function Stat({icon: Icon, label, value, note, alert, onClick}) { return <button type="button" className="stat-card stat-card-clickable" onClick={onClick}><div className="stat-top"><span>{label}</span><span className={alert ? 'stat-icon alert' : 'stat-icon'}><Icon size={18}/></span></div><div className="stat-value">{value}</div><div className="stat-note">{note}</div><span className="stat-open-hint">Tap to view <ChevronRight size={12}/></span></button>; }

function JobRow({job, onStatus, onAdjust, onPropose, onView}) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState('25');
  const [customAmount, setCustomAmount] = useState('');
  const [reason, setReason] = useState('Job completed sooner than estimated');
  const pending = job.status === 'Needs approval';
  const awaitingCustomer = job.status === 'Awaiting customer approval';
  const originalPrice = Number(job.originalPrice ?? job.price ?? 0);
  const adjusted = Number(job.adjustmentAmount || 0);
  const submitAdjustment = (e) => {
    e.preventDefault();
    onAdjust(job.id, amount === 'custom' ? customAmount : amount, reason);
    setEditing(false);
  };
  if(job.parentBookingId) return <div className="job-row-wrap"><div className="job-row"><div className="date-tile"><CalendarDays size={17}/><span>{job.date}</span></div><div className="job-main"><strong>{job.service}</strong><span>{job.customer} · {job.time}</span><small>{job.address}</small></div><div className="status approved">{job.status}</div><div className="job-actions"><button className="adjust-link" onClick={()=>onView(job.parentBookingId)}>Work card</button></div></div></div>;
  return <div className="job-row-wrap"><div className="job-row"><div className="date-tile"><CalendarDays size={17}/><span>{job.date}</span></div><div className="job-main"><strong>{job.service}</strong><span>{job.customer} · {job.time}{job.duration ? ` · ${job.duration} hr` : ''}</span><small><MapPin size={12}/>{job.address}</small>{job.notes && <small className="job-notes">Job details: {renderNotesWithLinks(job.notes)}</small>}{job.photoUrls?.length > 0 && <div className="job-photo-links">{job.photoUrls.map((url,index)=><a key={index} href={url} target="_blank" rel="noreferrer">View photo {index+1}</a>)}</div>}</div><div className="job-price">{job.price ? `$ ${job.price}` : 'Estimate'}{adjusted > 0 && <small className="adjusted-label">Final price</small>}</div><div className={job.status === 'Completed' ? 'status completed' : job.status === 'Declined' ? 'status declined' : pending || awaitingCustomer ? 'status pending' : 'status approved'}>{job.status}</div><div className="job-actions"><button className="adjust-link" onClick={() => onView(job.id)}>Details</button>{pending && <><button className="approve" onClick={() => onStatus(job.id, 'Approved')} title="Approve"><Check size={16}/></button><button className="decline" onClick={() => onStatus(job.id, 'Declined')} title="Decline"><X size={16}/></button></>}{(pending || awaitingCustomer) && <button className="adjust-link" onClick={() => onPropose(job)} title="Adjust booking and send proposal to customer">Adjust &amp; Send proposal</button>}</div></div>{job.proposalStatus && <div className="proposal-status">Revised proposal: {job.proposalStatus === 'awaiting_customer' ? 'Waiting for customer response' : job.proposalStatus === 'accepted' ? 'Accepted by customer' : job.proposalStatus === 'declined' ? 'Declined by customer' : job.proposalStatus}</div>}{job.status === 'Approved' && originalPrice > 0 && <div className="adjustment-area">{adjusted > 0 && <div className="adjustment-summary">Original: ${originalPrice} · Adjustment: -${adjusted} · Final: ${job.price}{job.adjustmentReason ? ` · ${job.adjustmentReason}` : ''}</div>}<button className="adjust-link" onClick={() => setEditing(!editing)}>{adjusted > 0 ? 'Edit price adjustment' : 'Adjust final price / refund'}</button>{editing && <form className="adjust-form" onSubmit={submitAdjustment}><label>Adjustment amount<select value={amount} onChange={e=>setAmount(e.target.value)}><option value="25">30 minutes — $25</option><option value="50">1 hour — $50</option><option value="75">1.5 hours — $75</option><option value="custom">Custom amount</option></select></label>{amount === 'custom' && <label>Custom amount ($)<input type="number" min="0" max={originalPrice} step="0.01" value={customAmount} onChange={e=>setCustomAmount(e.target.value)} required/></label>}<label>Reason<input value={reason} onChange={e=>setReason(e.target.value)} required/></label><div className="adjust-preview">Original ${originalPrice} − adjustment ${Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))} = final ${originalPrice-Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))}</div><div className="adjust-actions"><button type="button" className="secondary" onClick={()=>setEditing(false)}>Cancel</button><button type="submit" className="primary">Save adjustment</button></div><small>Records a price adjustment only. A real card refund requires payment processing to be connected.</small></form>}</div>}</div>;
}


function calendarDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calendarStatus(job) {
  if (job.status === 'Completed') return { label: 'Completed', className: 'completed' };
  if (job.status === 'Declined' || (job.proposalType !== 'reschedule' && job.proposalStatus === 'declined')) return { label: 'Declined', className: 'declined' };
  if (job.status === 'Awaiting customer approval' || (job.proposalType !== 'reschedule' && job.proposalStatus === 'awaiting_customer')) return { label: 'Awaiting customer', className: 'customer' };
  if (job.status === 'Needs approval') return { label: 'Needs approval', className: 'pending' };
  return { label: 'Approved', className: 'approved' };
}

function scheduleEntries(jobs){
  return jobs.flatMap(job=>{
    if(!job.visits?.length) return [job];
    return job.visits.filter(v=>v.visit_number===1||v.scheduled_date).map(v=>{
      const primary=v.visit_number===1;
      const date=primary?job.rawDate:v.scheduled_date, time=primary?job.rawTime:String(v.scheduled_time||'').slice(0,5);
      return {...job,id:v.id,parentBookingId:job.id,service:job.service+' · '+v.label,rawDate:date,rawTime:time,date:formatBookingDate(date),time:formatBookingTime(time),status:job.status==='Declined'?'Declined':v.completed?'Completed':job.status};
    });
  });
}
function VisitPanel({job,onVisit}){
  const visits=job.visits||[];
  const [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  const used=visits.reduce((sum,v)=>sum+Number(v.actual_minutes||0),0);
  const budget=Number(job.duration||0)*60;
  const openNew=()=>{setError('');setDraft({id:crypto.randomUUID(),label:visits.length?'Return visit '+(Math.max(...visits.map(v=>v.visit_number))+1):/filter/i.test(job.service||'')?'Replace filters & finish cleaning':'Return visit',date:'',time:'',minutes:'',miles:'',completed:false});};
  const edit=v=>{setError('');setDraft({id:v.id,primary:v.visit_number===1,label:v.label,date:v.scheduled_date||'',time:String(v.scheduled_time||'').slice(0,5),minutes:v.actual_minutes??'',miles:v.actual_miles??'',completed:v.completed});};
  const change=(key,value)=>setDraft(d=>({...d,[key]:value}));
  const save=async(e)=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await onVisit(job,draft.id,'save',draft);setDraft(null);}catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}};
  const remove=async(v)=>{if(lock.current||!window.confirm('Delete this visit? Its recorded mileage and time will be removed from the work card. Charges and materials will not change.'))return;lock.current=true;setBusy(true);setError('');try{await onVisit(job,v.id,'delete');setDraft(null);}catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}};
  if(job.visitsUnavailable)return <section className="panel details-panel" style={{margin:'12px 0'}}><h3>Visits</h3><p>Could not load visits. Refresh before editing or completing this job.</p></section>;
  if(!visits.length&&job.status==='Completed')return null;
  return <section className="panel details-panel" style={{margin:'12px 0'}}>
    <h3>Job visits</h3>
    {!visits.length?<small className="payment-help">Need to return another day? Add a visit to this work card. No new minimum charge or invoice.</small>:<>
      {budget>0&&<p><b>Labor time</b><span>{used} of {budget} min · {used<=budget?(budget-used)+' min remaining':(used-budget)+' min over estimate'}</span></p>}
      <p><b>Total recorded mileage</b><span>{Number(job.businessMiles||0).toFixed(2)} mi</span></p>
      {visits.map(v=><div key={v.id} style={{borderTop:'1px solid #ddd',padding:'10px 0'}}><p><b>{v.label}</b><span>{v.completed?'Completed':v.visit_number===1||v.scheduled_date?'Scheduled':'Not scheduled'}</span></p><small>{v.visit_number===1?job.date+' · '+job.time:v.scheduled_date?formatBookingDate(v.scheduled_date)+' · '+formatBookingTime(v.scheduled_time):'Schedule after approval / purchase'} · {v.actual_minutes==null?'Time not recorded':v.actual_minutes+' min'} · {v.actual_miles==null?'Miles not recorded':v.actual_miles+' mi'}</small><div className="details-contact-actions"><button className="secondary" disabled={busy} onClick={()=>edit(v)}>{v.completed?'Edit visit':'Record / edit visit'}</button>{v.visit_number!==1&&job.status!=='Completed'&&<button className="secondary" disabled={busy} onClick={()=>remove(v)}>Delete visit</button>}</div></div>)}
    </>}
    {job.status==='Approved'&&!draft&&<button className="secondary" style={{marginTop:10}} disabled={busy} onClick={openNew}><Plus size={16}/> Add {visits.length?'another visit':'return visit'}</button>}
    {draft&&<form onSubmit={save} style={{marginTop:12}}><h3>{draft.primary?'Initial visit':'Visit details'}</h3>
      <label className="payment-input-label">Visit name<input required maxLength="100" value={draft.label} onChange={e=>change('label',e.target.value)}/></label>
      {draft.primary?<small className="payment-help">Initial appointment: {job.date} · {job.time}. Its schedule uses the original appointment.</small>:<><label className="payment-input-label">Date (optional until scheduled)<input type="date" value={draft.date} required={Boolean(draft.time)||draft.completed} onChange={e=>change('date',e.target.value)}/></label><label className="payment-input-label">Time<input type="time" value={draft.time} required={Boolean(draft.date)||draft.completed} onChange={e=>change('time',e.target.value)}/></label></>}
      <label className="payment-input-label">Actual labor minutes<input type="number" inputMode="numeric" min="0" max="10080" step="1" required={draft.completed} value={draft.minutes} onChange={e=>change('minutes',e.target.value)}/></label>
      <label className="payment-input-label">Actual business miles<input type="number" inputMode="decimal" min="0" max="1000000" step="0.01" required={draft.completed} value={draft.miles} onChange={e=>change('miles',e.target.value)}/></label>
      <label style={{display:'flex',gap:8,alignItems:'center'}}><input type="checkbox" checked={draft.completed} disabled={job.status==='Completed'} onChange={e=>change('completed',e.target.checked)}/> Visit completed</label>
      <div className="details-contact-actions"><button className="primary" disabled={busy} type="submit">{busy?'Saving…':'Save visit'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Cancel</button></div>
    </form>}
    {error&&<p role="alert">{error}</p>}
    {visits.length>0&&<small className="payment-help">Visits share this work card's estimated labor, materials, payments and invoice. Time above is informational; it does not change the price.</small>}
  </section>;
}
function CalendarPage({ jobs, loading, onView }) {
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState(calendarDateKey(today));
  const [visibleMonth, setVisibleMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [viewMode, setViewMode] = useState('month');

  const selectedJobs = jobs.filter(job => job.rawDate === selectedDate);
  const monthStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const gridStart = new Date(monthStart);
  gridStart.setDate(1 - monthStart.getDay());
  const monthDays = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
  const selected = new Date(Number(selectedDate.slice(0, 4)), Number(selectedDate.slice(5, 7)) - 1, Number(selectedDate.slice(8, 10)));
  const weekStart = new Date(selected);
  weekStart.setDate(selected.getDate() - selected.getDay());
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return date;
  });
  const shownDays = viewMode === 'month' ? monthDays : weekDays;
  const changePeriod = direction => {
    if (viewMode === 'month') {
      const next = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + direction, 1);
      setVisibleMonth(next);
      setSelectedDate(calendarDateKey(next));
    } else {
      const next = new Date(selected);
      next.setDate(selected.getDate() + direction * 7);
      setSelectedDate(calendarDateKey(next));
      setVisibleMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    }
  };
  const goToday = () => {
    const now = new Date();
    setSelectedDate(calendarDateKey(now));
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };
  const heading = viewMode === 'month'
    ? visibleMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : `Week of ${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  return <div className="calendar-page">
    <PageHeading eyebrow="YOUR WORK SCHEDULE" title="Calendar" desc="Every scheduled visit, with a clear marker for its current stage."/>
    <div className="calendar-toolbar">
      <div className="calendar-period"><button className="calendar-arrow" onClick={() => changePeriod(-1)} aria-label="Previous period">‹</button><h2>{heading}</h2><button className="calendar-arrow" onClick={() => changePeriod(1)} aria-label="Next period">›</button></div>
      <div className="calendar-view-controls"><button className="secondary" onClick={goToday}>Today</button><div className="calendar-toggle"><button className={viewMode === 'month' ? 'active' : ''} onClick={() => setViewMode('month')}>Month</button><button className={viewMode === 'week' ? 'active' : ''} onClick={() => setViewMode('week')}>Week</button></div></div>
    </div>
    <div className="calendar-legend">
      <span><i className="calendar-dot pending"/>Needs approval</span>
      <span><i className="calendar-dot approved"/>Approved</span>
      <span><i className="calendar-dot customer"/>Awaiting customer</span>
      <span><i className="calendar-dot declined"/>Declined</span>
      <span><i className="calendar-dot completed"/>Completed</span>
    </div>
    <div className={viewMode === 'month' ? 'calendar-grid month-view' : 'calendar-grid week-view'}>
      {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day => <div className="calendar-weekday" key={day}>{day}</div>)}
      {shownDays.map(date => {
        const key = calendarDateKey(date);
        const dayJobs = jobs.filter(job => job.rawDate === key);
        const inMonth = date.getMonth() === visibleMonth.getMonth();
        return <button type="button" key={key} className={`calendar-day ${key === selectedDate ? 'selected' : ''} ${key === calendarDateKey(today) ? 'today' : ''} ${viewMode === 'month' && !inMonth ? 'outside-month' : ''}`} onClick={() => setSelectedDate(key)}>
          <span className="calendar-day-number">{date.getDate()}</span>
          {dayJobs.length > 0 && <span className="calendar-day-count">{dayJobs.length} {dayJobs.length === 1 ? 'visit' : 'visits'}</span>}
          <span className="calendar-day-dots">{Array.from(new Set(dayJobs.map(job => calendarStatus(job).className))).slice(0, 5).map(status => <i key={status} className={`calendar-dot ${status}`}/>)}</span>
          {viewMode === 'week' && dayJobs.slice(0, 2).map(job => <span key={job.id} className={`calendar-week-job ${calendarStatus(job).className}`}>{job.time} · {job.customer}</span>)}
        </button>;
      })}
    </div>
    <section className="calendar-day-detail">
      <div className="calendar-day-heading"><div><div className="eyebrow">DAILY SCHEDULE</div><h2>{selected.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h2></div><span>{selectedJobs.length} {selectedJobs.length === 1 ? 'visit' : 'visits'}</span></div>
      {loading ? <div className="empty">Loading your schedule…</div> : selectedJobs.length ? <div className="calendar-appointments">{selectedJobs.slice().sort((a,b) => String(a.rawTime || '').localeCompare(String(b.rawTime || ''))).map(job => {
        const stage = calendarStatus(job);
        return <button type="button" key={job.id} className="calendar-appointment" onClick={() => onView(job.parentBookingId||job.id)}>
          <i className={`calendar-dot ${stage.className}`}/>
          <span className="calendar-appointment-main"><strong>{job.time} · {job.customer}</strong><small>{job.service}{job.address ? ` · ${job.address}` : ''}</small></span>
          <span className={`calendar-stage ${stage.className}`}>{stage.label}</span>
          <span className="calendar-open">Details ›</span>
        </button>;
      })}</div> : <div className="calendar-empty"><CalendarDays size={22}/><strong>No bookings on this date</strong><span>Choose another date to see its appointments.</span></div>}
    </section>
  </div>;
}

function Bookings({onVisit,jobs, loading, recordsLoading, initialHistory=false, initialFilter, selectedBookingId, onSelectBooking, onRemoveWorkCard, onRestoreWorkCard, onStatus, onPayment, onMileage, onSaveExpense, expenses, tips = [], payments = [], onSaveTip, onComplete, onNew, onAdjust, onPropose, inventoryItems = [], materials = [], onAddMaterial, onChangeMaterial, onFilterAccounting}) {
  const [filter, setFilter] = useState(initialFilter || 'All');
  const [showDeletedHistory, setShowDeletedHistory] = useState(initialHistory);
  const activeJobs=jobs.filter(job=>!job.archivedAt);
  useEffect(() => { if (initialFilter) setFilter(initialFilter); }, [initialFilter]);
  const filters = [
    { label: 'All', count: activeJobs.length, test: () => true },
    { label: 'Today', count: activeJobs.filter(j => j.date === 'Today').length, test: j => j.date === 'Today' },
    { label: 'Needs approval', count: activeJobs.filter(j => j.status === 'Needs approval').length, test: j => j.status === 'Needs approval' },
    { label: 'Awaiting customer', count: activeJobs.filter(j => j.proposalStatus === 'awaiting_customer').length, test: j => j.proposalStatus === 'awaiting_customer' },
    { label: 'Approved', count: activeJobs.filter(j => j.status === 'Approved').length, test: j => j.status === 'Approved' },
    { label: 'Declined', count: activeJobs.filter(j => j.status === 'Declined').length, test: j => j.status === 'Declined' },
    { label: 'Revised accepted', count: activeJobs.filter(j => j.proposalStatus === 'accepted').length, test: j => j.proposalStatus === 'accepted' },
    { label: 'Revised declined', count: activeJobs.filter(j => j.proposalStatus === 'declined').length, test: j => j.proposalStatus === 'declined' },
    { label: 'Completed', count: activeJobs.filter(j => j.status === 'Completed').length, test: j => j.status === 'Completed' }
  ];
  const activeFilter = filters.find(f => f.label === filter) || filters[0];
  const filtered = activeJobs.filter(activeFilter.test);
  const selectedJob = jobs.find(job => job.id === selectedBookingId);
  if (selectedJob) return <BookingDetails onVisit={onVisit} key={selectedJob.id} job={selectedJob} onBack={() => onSelectBooking(null)} recordsLoading={recordsLoading} onRemoveWorkCard={onRemoveWorkCard} onRestoreWorkCard={onRestoreWorkCard} onStatus={onStatus} onPayment={onPayment} onMileage={onMileage} onSaveExpense={onSaveExpense} expenses={expenses} tips={tips} payments={payments} onSaveTip={onSaveTip} onComplete={onComplete} onPropose={onPropose} inventoryItems={inventoryItems} materials={materials} onAddMaterial={onAddMaterial} onChangeMaterial={onChangeMaterial} onFilterAccounting={onFilterAccounting}/>;
  if (showDeletedHistory) return <DeletedWorkCardHistory jobs={jobs} jobsLoading={loading} onBack={()=>setShowDeletedHistory(false)} onView={onSelectBooking}/>;
  return <><PageHeading eyebrow="SCHEDULE & CUSTOMER REQUESTS" title="Bookings" desc="Review requests and keep track of upcoming jobs." action={<button className="primary" onClick={onNew}><Plus size={17}/> New booking</button>}/><div style={{display:'flex',justifyContent:'flex-end',marginBottom:12}}><button type="button" className="secondary" onClick={()=>setShowDeletedHistory(true)}><ClipboardList size={16}/> Archived &amp; deleted work cards</button></div><div className="filters">{filters.map(f => <button key={f.label} className={filter === f.label ? 'filter active' : 'filter'} onClick={() => setFilter(f.label)}>{f.label} ({f.count})</button>)}</div><div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : filtered.length ? filtered.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onSelectBooking}/>) : <Empty/>}</div></>;
}


function paymentAmounts(job) {
  const total = Number(job.price || 0);
  const paid = Math.min(total, Math.max(0, Number(job.amountPaid || 0)));
  return { total, paid, remaining: Math.max(0, total - paid), status: paid <= 0 ? 'Unpaid' : paid >= total ? 'Paid' : 'Partially paid' };
}

function CustomerApprovalModal({job,onClose,onSaved,linkOnly=false}){
  const [records,setRecords]=useState([]);
  const [loading,setLoading]=useState(true);
  const [ready,setReady]=useState(false);
  const [choice,setChoice]=useState('');
  const [search,setSearch]=useState('');
  const [updateProfile,setUpdateProfile]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const phone=v=>String(v||'').replace(/[^0-9]/g,'').replace(/^1(?=[0-9]{10}$)/,'');
  const email=v=>String(v||'').trim().toLowerCase();
  const matches=c=>(phone(job.phone)&&phone(c.phone)===phone(job.phone))||(email(job.email)&&email(c.email)===email(job.email));
  useEffect(()=>{let active=true;supabase.from('business_customers').select('*').order('name').then(({data,error})=>{if(!active)return;if(error)setError(error.message);else{setRecords(data||[]);setReady(true);}setLoading(false);});return()=>{active=false;};},[]);
  const selected=records.find(c=>c.id===choice);
  const save=async e=>{
    e.preventDefault();if(busy||!ready||!choice)return;setBusy(true);setError('');
    try{
      const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)throw new Error('Please sign in again.');
      const payload={name:String(job.customer||'').trim(),phone:job.phone||'',email:job.email||'',address:job.address||'',contact_preferences:job.contactPreferences||[]};
      let customerId=choice;
      if(choice==='new'){
        const {data,error}=await supabase.from('business_customers').insert({...payload,owner_id:user.id}).select('*').single();
        if(error)throw error;customerId=data.id;setRecords(prev=>[...prev,data]);setChoice(customerId);
      }
      const {data:linked,error}=await supabase.from('bookings').update({...(!linkOnly?{status:'Approved'}:{}),business_customer_id:customerId}).eq('id',job.id).is('business_customer_id',null).select('id').single();
      if(error||!linked)throw error||new Error('Booking could not be linked.');
      if(selected&&updateProfile){
        const changes={updated_at:new Date().toISOString()};
        for(const k of ['phone','email','address'])if(payload[k])changes[k]=payload[k];
        if(payload.contact_preferences.length)changes.contact_preferences=payload.contact_preferences;
        const result=await supabase.from('business_customers').update(changes).eq('id',customerId).select('id').single();
        if(result.error){setError('Customer linked, but profile changes could not be saved. Close and edit the customer profile manually.');setReady(false);onSaved(customerId,'Profile changes could not be saved.');return;}
      }
      onSaved(customerId);
    }catch(e){setError(e.message||'Could not approve booking.');}finally{setBusy(false);}
  };
  return <div className="modal-backdrop"><form className="modal" onSubmit={save}><div className="modal-head"><div><div className="eyebrow">{linkOnly?"REVISED BOOKING":"APPROVE BOOKING"}</div><h2>Link customer</h2></div><button type="button" className="icon-button" disabled={busy} onClick={onClose}><X/></button></div>
    <p>{job.customer} · {job.phone||job.email||'No contact information'}</p>
    {loading?<p>Loading customer profiles…</p>:<><label>Search existing customers<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, phone or email"/></label>
    {records.filter(c=>matches(c)||[c.name,c.phone,c.email].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>Number(!!matches(b))-Number(!!matches(a))).map(c=><label key={c.id} style={{display:'flex',alignItems:'center',gap:8}}><input style={{width:'auto'}} type="radio" name="customer-link" checked={choice===c.id} onChange={()=>{setChoice(c.id);setUpdateProfile(false);}}/><span>{c.name} · {c.phone||c.email||'No contact info'} {matches(c)?' · Suggested match':''}</span></label>)}
    <label style={{display:'flex',alignItems:'center',gap:8}}><input style={{width:'auto'}} type="radio" name="customer-link" checked={choice==='new'} onChange={()=>{setChoice('new');setUpdateProfile(false);}}/>Create new customer profile</label>
    {selected&&<label style={{display:'flex',alignItems:'center',gap:8}}><input style={{width:'auto'}} type="checkbox" checked={updateProfile} onChange={e=>setUpdateProfile(e.target.checked)}/>Update profile phone, email, address and preferences from this booking (when provided)</label>}</>}
    {error&&<p role="alert" className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary" disabled={!ready||!choice||busy}>{busy?'Saving…':linkOnly?'Confirm & continue':'Confirm & approve'}</button></div></form></div>;
}


function CustomerAccountLink({customer}) {
  const [link,setLink]=useState(null);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState('');
  const [email,setEmail]=useState(customer.email||'');
  const [verified,setVerified]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    let active=true;
    setLoading(true);setLoadError('');
    supabase.from('business_customer_account_links').select('linked_email,linked_at').eq('business_customer_id',customer.id).maybeSingle().then(({data,error})=>{
      if(!active)return;
      if(error){setLink(null);setLoadError('Could not check the account link. Please try again.');}
      else setLink(data||null);
      setLoading(false);
    }).catch(()=>{if(active){setLink(null);setLoadError('Could not check the account link. Please try again.');setLoading(false);}});
    return()=>{active=false;};
  },[customer.id,refresh]);
  const change=async(unlink)=>{
    if(busy||loading||loadError)return;
    if(unlink&&!window.confirm('Unlink this customer account? They will no longer be able to view this customer record and its bookings. The work cards and financial records will remain.'))return;
    if(!unlink&&(!email.trim()||!verified))return;
    setBusy(true);setError('');setNotice('');
    try {
      const result=unlink
        ? await supabase.rpc('unlink_customer_account',{p_customer_id:customer.id})
        : await supabase.rpc('link_customer_account',{p_customer_id:customer.id,p_email:email.trim()});
      if(result.error)throw result.error;
      if(result.data?.success!==true)throw new Error('The account link could not be updated.');
      setVerified(false);setLoading(true);setRefresh(v=>v+1);
      setNotice(unlink?'Account unlinked. Customer and work card records were kept.':'Customer account linked.');
    }catch(e){setError(e.message||'Could not update the customer account.');}
    finally{setBusy(false);}
  };
  return <section style={{marginTop:20}}>
    <div className="section-head"><div><h2>Customer account</h2><p>Control access to this customer's booking history.</p></div></div>
    <div className="proposal-review">
      {loading?<p>Checking account link…</p>:loadError?<><p role="alert">{loadError}</p><button type="button" className="secondary" onClick={()=>setRefresh(v=>v+1)}>Retry</button></>:link?<><strong>Linked account</strong><p style={{overflowWrap:'anywhere'}}>{link.linked_email}</p><p>This account can view the customer's linked bookings and balances.</p><button type="button" className="secondary" disabled={busy} onClick={()=>change(true)}>{busy?'Unlinking…':'Unlink account'}</button></>:
      <form onSubmit={e=>{e.preventDefault();change(false);}}>
        <strong>No account linked</strong>
        <p>Only link a confirmed customer account after verifying that the account belongs to this customer. Linking grants access to their booking history.</p>
        <label className="payment-input-label">Customer account email<input type="email" autoComplete="off" required value={email} onChange={e=>{setEmail(e.target.value);setVerified(false);}} placeholder="Email used to sign in"/></label>
        <label style={{display:'flex',alignItems:'flex-start',gap:9,margin:'12px 0',fontSize:13,lineHeight:1.5}}><input type="checkbox" style={{marginTop:3,accentColor:'#476b50',width:18,height:18,flexShrink:0}} checked={verified} onChange={e=>setVerified(e.target.checked)}/>I verified that this account belongs to this customer.</label>
        <button className="primary" disabled={busy||!verified||!email.trim()} type="submit">{busy?'Linking…':'Link account'}</button>
      </form>}
      {notice&&<p role="status">{notice}</p>}{error&&<p className="recovery-error" role="alert">{error}</p>}
    </div>
  </section>;
}


const huntActions={identified:'Identified',inspected:'Inspected',cleaned:'Cleaned',replaced:'Replaced',not_serviced:'Not serviced'};
const huntConditions={good:'Good',needs_cleaning:'Needs cleaning',needs_replacement:'Needs replacement',not_accessible:'Not accessible',unknown:'Unknown'};
const huntSupply={undecided:'Decide later',customer:'Customer supplies',dusty:'Dusty supplies'};
const huntMaintenance={inspect:'Inspect',clean:'Clean',replace:'Replace',clean_or_replace:'Clean or replace'};
const huntToday=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const huntDate=v=>v?new Date(v+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Not recorded';
const huntAddress=v=>String(v||'').trim().toLowerCase().replace(/[.,]/g,'').replace(/\s+/g,' ');
function huntSchedule(f,spec,events){
  const ordered=[...events].sort((a,b)=>String(b.serviced_on).localeCompare(String(a.serviced_on))||String(b.created_at||'').localeCompare(String(a.created_at||'')));
  const action=spec?.maintenance_action||'inspect';
  const last=ordered.find(e=>{
    const complete=!['cleaned','replaced'].includes(e.action)||e.quantity==null||Number(e.quantity)>=Number(f.quantity||1);
    return complete&&(action==='replace'?e.action==='replaced':action==='clean'||action==='clean_or_replace'?['cleaned','replaced'].includes(e.action):['inspected','cleaned','replaced'].includes(e.action));
  });
  const interval=Number(f.interval_days_override||spec?.recommended_interval_days||0);
  let due=f.next_due_on_override||null;
  if(!due&&last&&Number.isInteger(interval)&&interval>0){const d=new Date(last.serviced_on+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+interval);if(Number.isFinite(d.getTime()))due=d.toISOString().slice(0,10);}
  return {ordered,last,interval,due};
}
function HomeMaintenancePanel({customerId,address='',bookingId=null,inventoryItems=[],materials=[],onFilterAccounting,customerJobs=[],onViewBooking,onCreateBooking,initiallyOpen=false}){
  const [open,setOpen]=useState(initiallyOpen),[homes,setHomes]=useState([]),[equipment,setEquipment]=useState([]),[filters,setFilters]=useState([]),[history,setHistory]=useState([]),[models,setModels]=useState([]),[specs,setSpecs]=useState([]);
  const [homeId,setHomeId]=useState(''),[expanded,setExpanded]=useState(''),[draft,setDraft]=useState(null),[historyId,setHistoryId]=useState(''),[archived,setArchived]=useState(false),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loadError,setLoadError]=useState(''),[revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!open||!customerId)return;
    let active=true;setLoading(true);setLoadError('');
    const read=async()=>{
      const [h,m,sp]=await Promise.all([supabase.from('business_customer_homes').select('*').eq('business_customer_id',customerId).order('name'),supabase.from('equipment_catalog').select('*').order('name'),supabase.from('equipment_filter_specs').select('*').order('name')]);
      if(h.error||m.error||sp.error)throw h.error||m.error||sp.error;
      const hs=h.data||[],ids=hs.map(x=>x.id);
      const e=ids.length?await supabase.from('customer_home_equipment').select('*').in('home_id',ids):{data:[]};if(e.error)throw e.error;
      const es=e.data||[],eids=es.map(x=>x.id);
      const f=eids.length?await supabase.from('customer_home_filters').select('*').in('home_equipment_id',eids):{data:[]};if(f.error)throw f.error;
      const fs=f.data||[],fids=fs.map(x=>x.id);
      const ev=fids.length?await supabase.from('customer_home_filter_history').select('*').in('home_filter_id',fids):{data:[]};if(ev.error)throw ev.error;
      if(!active)return;
      setHomes(hs);setModels(m.data||[]);setSpecs(sp.data||[]);setEquipment(es);setFilters(fs);setHistory(ev.data||[]);
      setHomeId(old=>hs.some(h=>h.id===old)?old:hs.find(h=>h.active!==false&&address&&huntAddress(h.address)===huntAddress(address))?.id||(!bookingId?hs.find(h=>h.active!==false)?.id:'')||'');
    };
    read().catch(e=>{if(active)setLoadError(e.message||'Could not load home maintenance.');}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[open,customerId,bookingId,address,revision]);
  const home=homes.find(h=>h.id===homeId);
  const eqs=equipment.filter(e=>e.home_id===homeId&&(archived||e.active!==false));
  const matchedBooking=!!(bookingId&&home&&address&&huntAddress(address)===huntAddress(home.address));
  const eligibleCards=home?customerJobs.filter(j=>j.businessCustomerId===customerId&&!j.archivedAt&&j.status!=='Declined'&&huntAddress(j.address)===huntAddress(home.address)):[];
  const selectedCardId=bookingId?(matchedBooking?bookingId:null):(draft?.targetBooking||null);
  const [lastSavedCard,setLastSavedCard]=useState(null);
  const clean=v=>String(v||'').trim()||null;
  const change=(key,value)=>setDraft(old=>({...old,[key]:value}));
  const begin=d=>{setDraft(d);setError('');setNotice('');setLastSavedCard(null);};
  const field=(key,label,placeholder='',type='text',required=false,min)=> <label className="payment-input-label" key={key}>{label}<input type={type} required={required} min={min} step={['cost','price'].includes(key)?'0.01':undefined} value={draft?.[key]??''} placeholder={placeholder} disabled={busy} onChange={e=>change(key,e.target.value)}/></label>;
  const notes=label=><label className="payment-input-label">{label}<textarea rows="2" value={draft?.notes||''} onChange={e=>change('notes',e.target.value)} disabled={busy}/></label>;
  const actions=label=><div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setDraft(null)}>Cancel</button><button type="submit" className="primary" disabled={busy}>{busy?'Saving…':label}</button></div>;
  const link=(url,label)=>catalogSafeUrl(url)?<a href={catalogSafeUrl(url)} target="_blank" rel="noopener noreferrer">{label} ↗</a>:null;
  const save=async task=>{if(busy)return;setBusy(true);setError('');setNotice('');try{await task();setDraft(null);setRevision(v=>v+1);}catch(e){setError(e.message||'Could not save. Please try again.');}finally{setBusy(false);}};
  const upsert=async(table,payload,id)=>{const query=id?supabase.from(table).update(payload).eq('id',id):supabase.from(table).insert(payload);const {data,error}=await query.select('*').single();if(error)throw error;return data;};
  const saveHome=e=>{e.preventDefault();if(!clean(draft.name)||!clean(draft.address)){setError('Enter a property name and address.');return;}const other=homes.find(h=>h.id!==draft.id&&huntAddress(h.address)===huntAddress(draft.address));if(other){setError('This property address is already saved. Select or restore it.');return;}
    save(async()=>{const h=await upsert('business_customer_homes',{business_customer_id:customerId,name:clean(draft.name),address:clean(draft.address),notes:clean(draft.notes),updated_at:new Date().toISOString()},draft.id);setHomeId(h.id);setExpanded('');setNotice('Property saved.');});};
  const assign=async(eqId,ids)=>{if(!ids.length)return;const rows=ids.map(id=>({home_equipment_id:eqId,filter_spec_id:id,quantity:Math.max(1,Number(specs.find(f=>f.id===id)?.default_quantity)||1)}));const {error}=await supabase.from('customer_home_filters').insert(rows);if(error)throw error;};
  const saveAppliance=e=>{e.preventDefault();if(!draft.modelId||!home){setError('Choose a saved equipment model.');return;}
    if(clean(draft.serial_number)&&equipment.some(eq=>eq.id!==draft.id&&eq.home_id===home.id&&eq.active!==false&&eq.equipment_id===draft.modelId&&String(eq.serial_number||'').trim().toLowerCase()===String(draft.serial_number).trim().toLowerCase())){setError('This appliance serial number is already recorded at this property.');return;}
    save(async()=>{const eq=await upsert('customer_home_equipment',{home_id:home.id,equipment_id:draft.modelId,serial_number:clean(draft.serial_number),location:clean(draft.location),installed_on:clean(draft.installed_on),notes:clean(draft.notes),updated_at:new Date().toISOString()},draft.id);setExpanded(eq.id);
      if(!draft.id&&draft.specIds?.length){try{await assign(eq.id,draft.specIds);}catch(err){setNotice('Appliance saved, but filters could not be assigned. Use Add filter to try again.');return;}}
      setNotice('Appliance saved.');});};
  const saveFilter=e=>{e.preventDefault();const qty=Number(draft.quantity),interval=draft.interval_days_override===''||draft.interval_days_override==null?null:Number(draft.interval_days_override);if(!Number.isInteger(qty)||qty<1||(interval!==null&&(!Number.isInteger(interval)||interval<1))){setError('Enter positive whole numbers for quantity and interval.');return;}
    save(async()=>{await upsert('customer_home_filters',{quantity:qty,interval_days_override:interval,next_due_on_override:draft.next_due_on_override||null,supply_preference:draft.supply_preference,notes:clean(draft.notes),updated_at:new Date().toISOString()},draft.id);setNotice('Filter settings saved.');});};
  const serviceLock=useRef(false);
  const serviceRequest=async(d,undo=false)=>{
    if(serviceLock.current)return;
    serviceLock.current=true;setBusy(true);setError('');setNotice('');
    try{
      const linked=bookingId?(matchedBooking?bookingId:null):(d.targetBooking||null);
      if(linked&&!bookingId&&!eligibleCards.some(j=>j.id===linked))throw new Error('That work card is no longer available for this property. Choose another card.');
      const source=linked&&d.action==='replaced'?d.source:'history';
      if(!undo&&source==='inventory'){
        const f=filters.find(x=>x.id===d.filterId),spec=specs.find(x=>x.id===f?.filter_spec_id),old=materials.find(m=>m.filter_history_id===d.requestId),item=inventoryItems.find(x=>x.id===(old?.inventory_item_id||spec?.inventory_item_id));
        const available=Number(item?.quantity_on_hand||0)+(old?.inventory_item_id&&old.inventory_item_id===item?.id?Number(old.quantity||0):0);
        if(!item||available<Number(d.quantity))throw new Error('Not enough stock. Choose Purchase & use immediately if you purchased this filter for the job.');
      }
      const {error}=await supabase.rpc('save_filter_service',{p_id:d.requestId,p_filter:d.filterId,p_booking:linked,p_action:d.action,p_condition:d.condition||null,p_date:d.serviced_on,p_quantity:['cleaned','replaced'].includes(d.action)?Number(d.quantity):null,p_notes:clean(d.notes),p_source:source||null,p_cost:d.cost===''?null:Number(d.cost||0),p_price:d.price===''?null:Number(d.price||0),p_charge:!!d.charge,p_edit:!!d.edit,p_undo:undo});
      if(error){if(/not enough inventory/i.test(error.message||''))throw new Error('Not enough inventory for this replacement. Choose Purchase & use immediately if you bought it for this job.');throw error;}
      setDraft(null);setRevision(v=>v+1);setLastSavedCard(linked);
      setNotice(undo?'Service undone; linked stock and charges restored.':linked&&source!=='history'?'Service and work card materials saved together.':'Maintenance history saved. No inventory or customer charges changed.');
      if(linked&&onFilterAccounting)await onFilterAccounting(linked);
    }catch(err){setError(err.message||'Could not save service. Please try again.');}finally{serviceLock.current=false;setBusy(false);}
  };
  const deleteService=async ev=>{
    if(serviceLock.current)return;
    const legacy=ev.service_source==null;
    const message=legacy?'Delete this older service entry? No linked material was recorded by the checklist; any manually entered work card materials or charges must be reviewed separately.':ev.service_source==='purchase'?'Delete this purchase and replacement record? The associated charge and COGS will be removed. This does not refund the supplier or return the physical filter.':ev.service_source==='inventory'?'Delete this replacement? The linked charge and material cost will be removed and the recorded quantity restored to inventory.':'Delete this service record? The maintenance schedule will be recalculated.';
    if(!window.confirm(message))return;
    serviceLock.current=true;setBusy(true);setError('');setNotice('');
    try{
      const {data,error}=await supabase.rpc('delete_filter_service',{p_history_id:ev.id});
      if(error)throw error;
      if(data?.id!==ev.id)throw new Error('Could not confirm deletion. Refresh history before trying again.');
      setHistory(old=>old.filter(x=>x.id!==ev.id));setDraft(old=>old?.requestId===ev.id?null:old);setRevision(v=>v+1);
      const linked=data.booking_id||ev.booking_id||null;setLastSavedCard(linked);
      setNotice(legacy?'Older service deleted. Review any separately recorded materials.':'Service deleted. Maintenance history and linked accounting updated.');
      if(linked&&onFilterAccounting)await onFilterAccounting(linked);
    }catch(err){setError(err.message||'Could not delete service. Please try again.');}finally{serviceLock.current=false;setBusy(false);}
  };
  const saveService=e=>{e.preventDefault();if(selectedCardId&&draft.action==='replaced'&&draft.source==='purchase'&&(!String(draft.cost).trim()||!String(draft.price).trim()||!Number.isFinite(Number(draft.cost))||!Number.isFinite(Number(draft.price))||Number(draft.cost)<0||Number(draft.price)<0)){setError('Confirm the actual purchase cost and selling price per filter.');return;}const f=filters.find(x=>x.id===draft.filterId),quantity=Number(draft.quantity),used=['cleaned','replaced'].includes(draft.action);if(!f||!draft.serviced_on||draft.serviced_on>huntToday()||(used&&(!Number.isInteger(quantity)||quantity<1||quantity>Number(f.quantity)))){setError('Check the service date and quantity serviced.');return;}serviceRequest(draft);};
  const purchaseDefaults=item=>{
    if(!item)return {cost:'',price:''};
    const estimated=item.supplier_unit_cost!=null||item.supplier_shipping_per_unit!=null?Number(item.supplier_unit_cost||0)+Number(item.supplier_shipping_per_unit||0):Number(item.purchase_cost||0);
    return {cost:estimated>0?estimated.toFixed(2):'',price:Number(item.selling_price||0)>0?Number(item.selling_price).toFixed(2):''};
  };
  const chooseServiceSource=(source,item)=>{
    setError('');
    setDraft(old=>{
      if(!old)return old;
      if(source!=='purchase'||old.source==='purchase')return {...old,source};
      const suggested=purchaseDefaults(item);
      const preserved=old.purchaseDraft||suggested;
      return {...old,source,...preserved,purchaseDraft:preserved};
    });
  };
  const editPurchaseAmount=(key,value)=>setDraft(old=>({...old,[key]:value,purchaseDraft:{cost:old.cost,price:old.price,[key]:value}}));
  const serviceDraft=(f,ev=null)=>{
    const m=ev&&materials.find(x=>x.filter_history_id===ev.id);
    return {type:'service',targetBooking:ev?.booking_id||'',requestId:ev?.id||crypto.randomUUID(),edit:!!ev,filterId:f.id,action:ev?.action||'inspected',condition:ev?.condition||'',serviced_on:ev?.serviced_on||huntToday(),quantity:String(ev?.quantity||f.quantity),notes:ev?.notes||'',source:ev?.service_source==='history'?'':ev?.service_source||'',cost:m?String(m.unit_cost):'',price:m?String(m.unit_price):'',charge:m?Number(m.customer_charge)>0:true,purchaseDraft:ev?.service_source==='purchase'&&m?{cost:String(m.unit_cost),price:String(m.unit_price)}:null};
  };
  const createServiceCard=()=>{
    if(!home||!draft||!onCreateBooking||busy)return;
    const requestId=draft.requestId;
    onCreateBooking(home,draft.serviced_on,job=>{
      setDraft(old=>old?.requestId===requestId?{...old,targetBooking:job.id}:old);
      setNotice('Work card created and selected. Finish recording the filter service below.');
    });
  };
  const toggleArchive=(table,item)=>{if(item.active!==false&&!window.confirm('Archive this record? Maintenance history will be retained.'))return;save(async()=>{await upsert(table,{active:item.active===false,updated_at:new Date().toISOString()},item.id);if(table==='business_customer_homes'&&item.active!==false){setHomeId('');setExpanded('');}setNotice(item.active===false?'Record restored.':'Record archived. History retained.');});};
  const chooseModel=m=>setDraft(old=>({...old,modelId:m.id,search:m.name,specIds:specs.filter(f=>f.equipment_id===m.id&&f.active!==false).map(f=>f.id)}));
  const selectedModel=models.find(m=>m.id===draft?.modelId);
  const q=String(draft?.search||'').trim().toLowerCase();
  const candidates=models.filter(m=>m.active!==false&&[m.name,m.equipment_type,m.manufacturer,m.model_number,m.manufacturer_part_number,m.barcode].filter(Boolean).join(' ').toLowerCase().includes(q)).slice(0,12);
  return <section className="panel" style={{margin:'12px 0'}}>
    <div className="panel-title"><div><h3>The Great Filter Hunt</h3><p>Home equipment and maintenance</p></div><button type="button" className="secondary" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>{open?'Close':'Open'} <ChevronDown size={15}/></button></div>
    {open&&(!customerId?<p className="payment-help">Link this booking to a customer first, or start from the customer's record in Customers.</p>:loading?<p>Loading home maintenance…</p>:loadError?<><p role="alert" className="form-error">{loadError}</p><button type="button" className="secondary" onClick={()=>setRevision(v=>v+1)}>Retry</button></>:<>
      {error&&<p role="alert" className="form-error">{error}</p>}{notice&&<p role="status" className="payment-help" style={{color:'#365843',fontWeight:600}}>{notice}</p>}{notice&&lastSavedCard&&onViewBooking&&<button type="button" className="secondary" onClick={()=>onViewBooking(lastSavedCard)}>Open linked work card</button>}
      <label className="payment-input-label">Property<select value={homeId} disabled={busy} onChange={e=>{setHomeId(e.target.value);setDraft(null);setExpanded('');setHistoryId('');setError('');}}><option value="">Choose property</option>{homes.filter(h=>archived||h.active!==false||h.id===homeId).map(h=><option key={h.id} value={h.id}>{h.name} · {h.address}{h.active===false?' (archived)':''}</option>)}</select></label>
      <div className="modal-actions" style={{justifyContent:'flex-start',flexWrap:'wrap'}}><button type="button" className="secondary" disabled={busy} onClick={()=>begin({type:'home',name:'Home',address:address||'',notes:''})}><Plus size={15}/> Add property</button>{home&&<button type="button" className="secondary" disabled={busy} onClick={()=>begin({...home,type:'home'})}>Edit property</button>}</div>
      <label style={{display:'flex',alignItems:'center',gap:8,fontSize:13,margin:'10px 0'}}><input type="checkbox" style={{width:'auto'}} checked={archived} onChange={e=>setArchived(e.target.checked)}/> Show archived records</label>
      {draft?.type==='home'&&<form className="proposal-review" onSubmit={saveHome}><strong>{draft.id?'Edit property':'Add property'}</strong>{field('name','Property name','Home','text',true)}{field('address','Service address','','text',true)}{notes('Private notes')}{actions('Save property')}</form>}
      {!home&&draft?.type!=='home'&&<p className="payment-help">Add or choose a service property to begin.</p>}
      {home&&<>
        <div className="proposal-review"><strong>{home.name}{home.active===false?' · Archived':''}</strong><p>{home.address}</p>{home.notes&&<p>{home.notes}</p>}{bookingId&&!matchedBooking&&<p className="payment-help">This property differs from the job address. Its maintenance history will be saved without linking this work card.</p>}<button type="button" className="text-button" disabled={busy} onClick={()=>toggleArchive('business_customer_homes',home)}>{home.active===false?'Restore property':'Archive property'}</button></div>
        <div className="section-head"><h3>Appliances</h3>{home.active!==false&&<button type="button" className="primary" disabled={busy} onClick={()=>begin({type:'appliance',modelId:'',search:'',specIds:[],serial_number:'',location:'',installed_on:'',notes:''})}><Plus size={15}/> Add appliance</button>}</div>
        {draft?.type==='appliance'&&<form className="proposal-review" onSubmit={saveAppliance}>
          <strong>{draft.id?'Edit appliance':'Choose a saved equipment model'}</strong>
          {!draft.id&&<><label className="payment-input-label">Search equipment catalog<input type="search" value={draft.search} placeholder="Manufacturer, model, part number" onChange={e=>setDraft(old=>({...old,search:e.target.value,modelId:'',specIds:[]}))} disabled={busy}/></label>{!selectedModel&&<div className="payment-list">{candidates.map(m=><button type="button" className="payment-row" key={m.id} onClick={()=>chooseModel(m)} disabled={busy}><span className="payment-row-main"><strong>{m.name}</strong><small>{[m.manufacturer,m.model_number,m.manufacturer_part_number].filter(Boolean).join(' · ')}</small></span><span>Use ›</span></button>)}</div>}{!selectedModel&&!candidates.length&&<p className="payment-help">No matching equipment. Add it under Business → Equipment catalog, then return here.</p>}</>}
          {selectedModel&&<><p><strong>{selectedModel.name}</strong>{selectedModel.manufacturer_part_number?' · Part '+selectedModel.manufacturer_part_number:''}</p>{link(selectedModel.manufacturer_url,'Manufacturer instructions')}</>}
          {field('serial_number','Serial number (individual appliance)','Appliance label')}{field('location','Location','Kitchen, basement…')}{field('installed_on','Installed on (optional)','','date')}{notes('Private notes')}
          {!draft.id&&selectedModel&&<><strong>Compatible filters</strong>{specs.filter(f=>f.equipment_id===selectedModel.id&&f.active!==false).map(f=><label key={f.id} style={{display:'flex',gap:8,alignItems:'center',margin:'8px 0'}}><input type="checkbox" style={{width:'auto'}} checked={draft.specIds.includes(f.id)} disabled={busy} onChange={e=>{const yes=e.target.checked;setDraft(old=>({...old,specIds:yes?[...old.specIds,f.id]:old.specIds.filter(id=>id!==f.id)}));}}/><span>{f.name}{f.filter_part_number?' · '+f.filter_part_number:''}{f.filter_size?' · '+f.filter_size:''}</span></label>)}{!specs.some(f=>f.equipment_id===selectedModel.id&&f.active!==false)&&<p className="payment-help">No filter specifications saved for this model yet.</p>}</>}
          {actions('Save appliance')}
        </form>}
        {!eqs.length&&draft?.type!=='appliance'&&<p className="payment-help">No appliances recorded at this property yet.</p>}
        {eqs.map(eq=>{const model=models.find(m=>m.id===eq.equipment_id),fs=filters.filter(f=>f.home_equipment_id===eq.id&&(archived||f.active!==false)),available=specs.filter(f=>f.equipment_id===eq.equipment_id&&f.active!==false&&!filters.some(x=>x.home_equipment_id===eq.id&&x.filter_spec_id===f.id));const locked=busy||home.active===false||eq.active===false;
          return <div className="proposal-review" key={eq.id} style={{marginBottom:10}}>
            <button type="button" className="payment-row" style={{width:'100%',textAlign:'left'}} aria-expanded={expanded===eq.id} onClick={()=>{setExpanded(expanded===eq.id?'':eq.id);setDraft(null);setHistoryId('');}}><span className="payment-row-main"><strong>{model?.name||'Saved appliance'}{eq.active===false?' · Archived':''}</strong><small>{eq.location||'Location not recorded'} · {fs.length} filters</small></span><ChevronDown size={17}/></button>
            {expanded===eq.id&&<><p>{[model?.manufacturer,model?.model_number].filter(Boolean).join(' · ')}</p>{model?.manufacturer_part_number&&<p><strong>Manufacturer part:</strong> {model.manufacturer_part_number}</p>}{eq.serial_number&&<p><strong>Serial:</strong> {eq.serial_number}</p>}{eq.notes&&<p>{eq.notes}</p>}{link(model?.manufacturer_url,'Manufacturer instructions')}
              <div className="modal-actions" style={{justifyContent:'flex-start',flexWrap:'wrap'}}><button type="button" className="secondary" disabled={locked} onClick={()=>begin({...eq,type:'appliance',modelId:eq.equipment_id,specIds:[]})}>Edit appliance</button><button type="button" className="text-button" disabled={busy||home.active===false} onClick={()=>toggleArchive('customer_home_equipment',eq)}>{eq.active===false?'Restore appliance':'Archive appliance'}</button>{available.length>0&&<button type="button" className="secondary" disabled={locked} onClick={()=>begin({type:'assign',eqId:eq.id,specId:''})}><Plus size={14}/> Add filter</button>}</div>
              {draft?.type==='assign'&&draft.eqId===eq.id&&<form className="panel" onSubmit={e=>{e.preventDefault();if(draft.specId)save(async()=>{await assign(eq.id,[draft.specId]);setNotice('Filter added.');});}}><label className="payment-input-label">Compatible filter<select required value={draft.specId} onChange={e=>change('specId',e.target.value)} disabled={busy}><option value="">Choose filter</option>{available.map(f=><option key={f.id} value={f.id}>{f.name} {f.filter_part_number||''} {f.filter_size||''}</option>)}</select></label>{actions('Add filter')}</form>}
              {!fs.length&&<p className="payment-help">No filters assigned. Add compatible specifications in the equipment catalog if needed.</p>}
              {fs.map(f=>{const spec=specs.find(x=>x.id===f.filter_spec_id),item=inventoryItems.find(x=>x.id===spec?.inventory_item_id),schedule=huntSchedule(f,spec,history.filter(x=>x.home_filter_id===f.id)),due=schedule.due,last=schedule.ordered[0],disabled=locked||f.active===false;
                const serviceMaterial=draft?.filterId===f.id&&draft.edit?materials.find(m=>m.filter_history_id===draft.requestId):null;
                const supplyItem=serviceMaterial?.inventory_item_id?inventoryItems.find(x=>x.id===serviceMaterial.inventory_item_id)||item:item;
                const availableStock=Number(supplyItem?.quantity_on_hand||0)+(serviceMaterial?.inventory_item_id&&serviceMaterial.inventory_item_id===supplyItem?.id?Number(serviceMaterial.quantity||0):0);
                const enoughStock=!!supplyItem&&(supplyItem.active!==false||serviceMaterial?.inventory_item_id===supplyItem.id)&&availableStock>=Math.max(1,Number(draft?.quantity||f.quantity));
                const purchaseQty=Math.max(0,Number(draft?.quantity)||0),purchaseCost=Number(draft?.cost||0)*purchaseQty,purchaseCharge=draft?.charge?Number(draft?.price||0)*purchaseQty:0;
                return <div className="panel" key={f.id} style={{marginTop:10}}><h3 style={{fontSize:16}}>{spec?.name||'Saved filter'}{f.active===false?' · Archived':''}</h3><p>{[spec?.filter_manufacturer,spec?.filter_part_number,spec?.filter_size,spec?.filter_rating].filter(Boolean).join(' · ')}</p><p><strong>{huntMaintenance[spec?.maintenance_action]||'Inspect'}</strong> · {f.interval_days_override?f.interval_days_override+' days (override)':spec?.recommended_interval||((spec?.recommended_interval_days||0)>0?spec.recommended_interval_days+' days':'Interval not set')} · Qty {f.quantity}</p><p>Last service: {schedule.last?huntDate(schedule.last.serviced_on)+' · '+huntActions[schedule.last.action]:'Not recorded'}</p>{last&&<p>Latest observation: {huntActions[last.action]}{last.condition?' · '+huntConditions[last.condition]:''}</p>}<p style={{fontWeight:600,color:due&&due<huntToday()?'#983d31':'#365843'}}>Next recommended: {due?huntDate(due)+(due<huntToday()?' · Overdue':due===huntToday()?' · Due today':''):schedule.interval?'Record the first service':'Set interval days to schedule'}</p><p>Supply: {huntSupply[f.supply_preference]||'Decide later'}{item?' · $'+Number(item.selling_price||0).toFixed(2)+' per filter':''}</p>{f.notes&&<p>{f.notes}</p>}<div style={{display:'flex',gap:10,flexWrap:'wrap'}}>{link(spec?.instructions_url,'Filter instructions')}{link(spec?.product_url,'Replacement product')}</div>
                  <div className="modal-actions" style={{justifyContent:'flex-start',flexWrap:'wrap'}}><button type="button" className="primary" disabled={disabled} onClick={()=>begin(serviceDraft(f))}>Record service</button><button type="button" className="secondary" disabled={disabled} onClick={()=>begin({...f,type:'filter',quantity:String(f.quantity),interval_days_override:f.interval_days_override??'',next_due_on_override:f.next_due_on_override||''})}>Edit filter</button><button type="button" className="text-button" disabled={locked} onClick={()=>toggleArchive('customer_home_filters',f)}>{f.active===false?'Restore':'Archive'}</button><button type="button" className="text-button" onClick={()=>setHistoryId(historyId===f.id?'':f.id)}>{historyId===f.id?'Hide history':'History ('+schedule.ordered.length+')'}</button></div>
                  {draft?.type==='filter'&&draft.id===f.id&&<form className="proposal-review" onSubmit={saveFilter}>{field('quantity','Quantity','','number',true,1)}{field('interval_days_override','Interval override (days)','Use catalog interval','number',false,1)}{field('next_due_on_override','Due date override','','date')}<label className="payment-input-label">Supply preference<select value={draft.supply_preference} onChange={e=>change('supply_preference',e.target.value)} disabled={busy}>{Object.entries(huntSupply).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>{notes('Private notes')}{actions('Save settings')}</form>}
                  {draft?.type==='service'&&draft.filterId===f.id&&<form className="proposal-review" onSubmit={saveService}><label className="payment-input-label">Action<select value={draft.action} onChange={e=>change('action',e.target.value)} disabled={busy}>{Object.entries(huntActions).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label className="payment-input-label">Condition<select value={draft.condition} onChange={e=>change('condition',e.target.value)} disabled={busy}><option value="">Not recorded</option>{Object.entries(huntConditions).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label className="payment-input-label">Service date<input type="date" required max={huntToday()} value={draft.serviced_on} onChange={e=>change('serviced_on',e.target.value)} disabled={busy}/></label>{['cleaned','replaced'].includes(draft.action)&&field('quantity','Quantity serviced','','number',true,1)}{notes('Observations')}{!bookingId&&<><label className="payment-input-label">Record against<select value={draft.targetBooking||''} disabled={busy||draft.edit} onChange={e=>change('targetBooking',e.target.value)}><option value="">Maintenance history only (no charge)</option>{eligibleCards.map(j=><option key={j.id} value={j.id}>{j.rawDate||j.date} · {j.service} · {j.status}</option>)}</select></label>{!draft.edit&&onCreateBooking&&<button type="button" className="secondary" disabled={busy} onClick={createServiceCard}><Plus size={15}/> Create new work card</button>}{!eligibleCards.length&&<p className="payment-help">No available work cards at this property. Create one or record history only.</p>}</>}{bookingId&&matchedBooking&&<p className="payment-help">Recording against this work card.</p>}{selectedCardId&&draft.action==='replaced'?<><label className="payment-input-label">Replacement source<select required value={draft.source} disabled={busy} onChange={e=>chooseServiceSource(e.target.value,item)}><option value="">Choose how supplied</option><option value="purchase">Purchase &amp; use immediately</option><option value="inventory" disabled={!enoughStock}>Use existing inventory{ supplyItem?' · '+availableStock+' available':' · No linked product'}</option><option value="customer">Customer-provided filter</option></select></label>{!enoughStock&&draft.source!=='customer'&&<p className="payment-help">Not enough stock? Choose Purchase &amp; use immediately. No restock or separate inventory entry is needed.</p>}{draft.source==='inventory'&&!enoughStock&&<button type="button" className="secondary" disabled={busy} onClick={()=>chooseServiceSource('purchase',item)}>Switch to purchase &amp; use</button>}{draft.source==='purchase'&&<><p><strong>{spec?.name||'Replacement filter'}</strong>{spec?.filter_part_number?' · '+spec.filter_part_number:''}</p>{link(spec?.product_url,'Open replacement product')}{item&&<p className="payment-help">Saved pricing is filled in when available. Confirm your actual cost including tax, shipping and fees, and the agreed selling price.</p>}<label className="payment-input-label">Actual cost per filter ($)<input type="number" inputMode="decimal" required min="0" step="0.01" value={draft.cost} disabled={busy} onChange={e=>editPurchaseAmount('cost',e.target.value)}/></label><label className="payment-input-label">Agreed selling price per filter ($)<input type="number" inputMode="decimal" required min="0" step="0.01" value={draft.price} disabled={busy} onChange={e=>editPurchaseAmount('price',e.target.value)}/></label><p className="payment-help">Saves one job material using the quantity purchased and installed. Stock stays unchanged; purchase cost is recorded as COGS.</p></>}{draft.source==='inventory'&&supplyItem&&<p>Inventory price: ${Number(serviceMaterial?.inventory_item_id===supplyItem.id?serviceMaterial.unit_price:supplyItem.selling_price||0).toFixed(2)} each</p>}{['inventory','purchase'].includes(draft.source)&&<label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" style={{width:'auto'}} checked={draft.charge} disabled={busy} onChange={e=>change('charge',e.target.checked)}/> Charge customer for filter</label>}{draft.source==='purchase'&&draft.cost!==''&&draft.price!==''&&<div className="proposal-review"><p>Actual material cost: ${purchaseCost.toFixed(2)}</p><p>Customer charge: ${purchaseCharge.toFixed(2)}</p>{draft.charge?<p>Product gross profit: ${(purchaseCharge-purchaseCost).toFixed(2)}</p>:<p>Included job material cost</p>}<p>Inventory change: 0</p></div>}<p className="payment-help">Saving also records the material on this work card. Do not add the same filter separately.</p></>:<p className="payment-help">History only. No product charge, cost or inventory movement.</p>}{actions(selectedCardId&&draft.action==='replaced'&&draft.source==='purchase'?'Save purchase & replacement':'Save service')}</form>}
                  {historyId===f.id&&<div className="payment-list" style={{marginTop:10}}>{schedule.ordered.length?schedule.ordered.map(ev=><div key={ev.id} className="payment-row"><span className="payment-row-main"><strong>{huntActions[ev.action]} · {huntDate(ev.serviced_on)}</strong><small>{ev.condition?huntConditions[ev.condition]:''}{ev.quantity?' · Qty '+ev.quantity:''}{ev.booking_id?' · Linked work card':''}</small>{ev.notes&&<small>{ev.notes}</small>}{ev.service_source&&ev.service_source!=='history'&&<small>Material linked · {ev.service_source==='customer'?'Customer supplied':ev.service_source==='inventory'?'Inventory':'Purchased & used'}</small>}</span><div className="modal-actions" style={{flexWrap:'wrap'}}>{ev.service_source&&((matchedBooking&&ev.booking_id===bookingId)||(!ev.booking_id&&!matchedBooking)||(!bookingId&&eligibleCards.some(j=>j.id===ev.booking_id)))&&<button type="button" className="secondary" disabled={disabled} onClick={()=>begin(serviceDraft(f,ev))}>Edit</button>}<button type="button" className="secondary" style={{color:'#983d31'}} disabled={busy} onClick={()=>deleteService(ev)}><Trash2 size={14}/> Delete service</button></div></div>):<p>No maintenance history yet.</p>}</div>}
                </div>;
              })}
            </>}
          </div>;
        })}
      </>}
    </>)}
  </section>;
}

function CustomersPage({ jobs, loading, onView, selected, setSelected, onNewBooking, inventoryItems=[], materials=[], onFilterAccounting }) {
  const [search,setSearch]=useState('');
  const [records,setRecords]=useState([]);
  const [fetching,setFetching]=useState(true);
  const [error,setError]=useState('');
  const [draft,setDraft]=useState(null);
  const [saving,setSaving]=useState(false);
  const load=async()=>{
    setFetching(true);setError('');
    try {
      const {data,error}=await supabase.from('business_customers').select('*').order('name');
      if(error)throw error;
      setRecords(data||[]);
    }catch(e){setError(e.message||'Could not load customers.');}
    finally{setFetching(false);}
  };
  useEffect(()=>{load();},[]);
  const customers=useMemo(()=>records.map(c=>({...c,key:c.id,phones:c.phone?[c.phone]:[],emails:c.email?[c.email]:[],addresses:c.address?[c.address]:[],jobs:jobs.filter(j=>j.businessCustomerId===c.id).sort((a,b)=>String(b.rawDate||'').localeCompare(String(a.rawDate||'')))})),[records,jobs]);
  const beginEdit=c=>{setError('');setDraft({id:c?.id||null,name:c?.name||'',phone:c?.phone||'',email:c?.email||'',address:c?.address||'',notes:c?.notes||'',contact_preferences:c?.contact_preferences||[]});};
  const save=async e=>{
    e.preventDefault();if(saving)return;
    if(!draft.name.trim()){setError('Please enter a customer name.');return;}
    if(draft.contact_preferences.includes('Email')&&!draft.email.trim()){setError('Please enter an email address.');return;}
    if(draft.contact_preferences.some(p=>p==='Phone call'||p==='Text message')&&!draft.phone.trim()){setError('Please enter a phone number.');return;}
    setSaving(true);setError('');
    try{
      const payload={name:draft.name.trim(),phone:draft.phone.trim(),email:draft.email.trim(),address:draft.address.trim(),notes:draft.notes.trim(),contact_preferences:draft.contact_preferences,updated_at:new Date().toISOString()};
      const query=draft.id?supabase.from('business_customers').update(payload).eq('id',draft.id):supabase.from('business_customers').insert(payload);
      const {data,error}=await query.select('*').single();
      if(error)throw error;
      setRecords(prev=>[...prev.filter(c=>c.id!==data.id),data].sort((a,b)=>a.name.localeCompare(b.name)));
      setSelected(data.id);setDraft(null);
    }catch(e){setError(e.message||'Could not save customer.');}finally{setSaving(false);}
  };
  if(draft)return <><PageHeading eyebrow="CUSTOMER DIRECTORY" title={draft.id?'Edit customer':'Add customer'} desc="Private business customer record."/>
    <form onSubmit={save}>
      {['name','phone','email','address'].map(k=><label className="payment-input-label" key={k}>{k==='name'?'Name (required)':k.charAt(0).toUpperCase()+k.slice(1)}<input required={k==='name'} type={k==='email'?'email':k==='phone'?'tel':'text'} value={draft[k]} onChange={e=>setDraft(d=>({...d,[k]:e.target.value}))}/></label>)}
      <div className="section-head"><h2>Preferred contact</h2></div>
      {['Text message','Phone call','Email'].map(p=><label key={p} style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}><input type="checkbox" checked={draft.contact_preferences.includes(p)} onChange={e=>{const checked=e.target.checked;setDraft(d=>({...d,contact_preferences:checked?[...d.contact_preferences,p]:d.contact_preferences.filter(v=>v!==p)}));}}/>{p}</label>)}
      <label className="payment-input-label">Private notes<textarea rows={4} value={draft.notes} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))}/></label>
      {error&&<p role="alert">{error}</p>}
      <button type="submit" className="primary-button" disabled={saving}>{saving?'Saving…':'Save customer'}</button> <button type="button" className="text-button" disabled={saving} onClick={()=>{setDraft(null);setError('');}}>Cancel</button>
    </form></>;
  const balance = c => c.jobs.filter(j=>['Approved','Completed'].includes(j.status)).reduce((sum,j)=>sum+paymentAmounts(j).remaining,0);
  const customer = customers.find(c=>c.key===selected);
  const query = search.trim().toLowerCase();
  const visible = customers.filter(c=>[c.name,...c.phones,...c.emails,...c.addresses].join(' ').toLowerCase().includes(query) || (query.replace(/[^0-9]/g,'').length>=3 && [...c.phones].some(p=>String(p).replace(/[^0-9]/g,'').includes(query.replace(/[^0-9]/g,'')))));
  if (customer) return <><PageHeading eyebrow="CUSTOMER HISTORY" title={customer.name} desc="Contact information and previous bookings."/><button type="button" className="primary" onClick={()=>onNewBooking(customer)}><Plus size={16}/> New booking</button>
    <button type="button" className="text-button" onClick={()=>setSelected(null)}>‹ All customers</button>
    <div className="payment-summary-grid">
      <div className="payment-summary-card"><span>Work cards</span><strong>{customer.jobs.length}</strong></div>
      <div className="payment-summary-card"><span>Completed jobs</span><strong>{customer.jobs.filter(j=>j.status==='Completed').length}</strong></div>
      <div className="payment-summary-card"><span>Outstanding</span><strong>${balance(customer).toFixed(2)}</strong></div>
    </div>
    <div className="section-head"><h2>Contact information</h2><button type="button" className="text-button" onClick={()=>beginEdit(customer)}>Edit customer</button></div><p>Preferred contact: {customer.contact_preferences?.join(', ') || 'Not specified'}</p>
    <div className="payment-list">{[...customer.phones].map(p=><div className="payment-row" key={'p'+p}><span className="payment-row-main"><strong>{p}</strong><small>Phone</small></span><a href={'tel:'+p}>Call</a><a href={'sms:'+p}>Text</a></div>)}{[...customer.emails].map(e=><div className="payment-row" key={'e'+e}><span className="payment-row-main"><strong>{e}</strong><small>Email</small></span><a href={'mailto:'+e}>Email</a></div>)}{[...customer.addresses].map(a=><div className="payment-row" key={'a'+a}><span className="payment-row-main"><strong>{a}</strong><small>Service address</small></span></div>)}</div>
    <CustomerAccountLink key={customer.id} customer={customer}/><HomeMaintenancePanel key={'home-'+customer.id} customerId={customer.id} address={customer.address} inventoryItems={inventoryItems} materials={materials} onFilterAccounting={onFilterAccounting} customerJobs={customer.jobs} onViewBooking={onView} onCreateBooking={(property,serviceDate,onCreated)=>onNewBooking({...customer,address:property.address,filterService:true,filterServiceDate:serviceDate},onCreated)}/><div className="section-head"><h2>Private notes</h2></div><p style={{whiteSpace:"pre-wrap"}}>{customer.notes || "No notes yet."}</p><div className="section-head"><div><h2>Booking history</h2><p>Tap any work card to view its details.</p></div></div>
    <div className="payment-list">{customer.jobs.map(j=><button type="button" className="payment-row" key={j.id} onClick={()=>onView(j.id)}><span className="payment-row-main"><strong>{j.service}</strong><small>{j.rawDate || j.date} · {j.archivedAt?'Archived · ':''}{j.status}</small></span><span className="calendar-open">Details ›</span></button>)}</div>
  </>;
  return <><PageHeading eyebrow="CUSTOMER DIRECTORY" title="Customers" desc="Find your customers and their booking history in one place."/>
    <button type="button" className="text-button" onClick={()=>beginEdit(null)}>+ Add customer</button><label className="payment-input-label">Search customers<input type="search" placeholder="Name, phone, email or address" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    {error && <p role="alert">{error} <button type="button" onClick={load}>Retry</button></p>}
    <div className="section-head"><h2>Customer directory</h2><span>{visible.length} customers</span></div>
    {(loading || fetching) ? <div className="empty">Loading customers…</div> : visible.length ? <div className="payment-list">{visible.map(c=><button type="button" className="payment-row" key={c.key} onClick={()=>setSelected(c.key)}><span className="payment-row-main"><strong>{c.name}</strong><small>{[...c.phones][0] || [...c.emails][0] || 'No contact information'} · {c.jobs.length} {c.jobs.length===1?'booking':'bookings'}</small></span><span className="calendar-open">View ›</span></button>)}</div> : <div className="empty"><Users size={24}/><strong>{query?'No matching customers':'No customers yet'}</strong><span>{query?'Try another search.':'Add your first customer to get started.'}</span></div>}
  </>;
}

function PaymentsPage({ jobs, payments = [], loading, loadingPayments, onView }) {
  const billable = jobs.filter(job => ['Approved', 'Completed'].includes(job.status) && Number(job.price || 0) > 0);
  const outstanding = billable.reduce((sum, job) => sum + paymentAmounts(job).remaining, 0);
  const collected = billable.reduce((sum, job) => sum + paymentAmounts(job).paid, 0);
  const unpaid = billable.filter(job => paymentAmounts(job).status === 'Unpaid');
  const partial = billable.filter(job => paymentAmounts(job).status === 'Partially paid');
  return <><PageHeading eyebrow="MONEY & CUSTOMER PAYMENTS" title="Payment tracker" desc="Track what customers have paid and what is still outstanding."/>
    <div className="payment-summary-grid">
      <div className="payment-summary-card"><span>Total outstanding</span><strong>${outstanding.toFixed(2)}</strong><small>Approved and completed jobs</small></div>
      <div className="payment-summary-card"><span>Total collected</span><strong>${collected.toFixed(2)}</strong><small>Payments recorded so far</small></div>
      <div className="payment-summary-card"><span>Unpaid / partial</span><strong>{unpaid.length + partial.length}</strong><small>{unpaid.length} unpaid · {partial.length} partially paid</small></div>
    </div>
    <div className="section-head"><div><h2>Customer balances</h2><p>Tap a job to record or update a payment.</p></div><span>{billable.length} billable jobs</span></div>
    {loading ? <div className="empty">Loading payments…</div> : billable.length ? <div className="payment-list">
      {billable.map(job => { const p = paymentAmounts(job); return <button type="button" className="payment-row" key={job.id} onClick={() => onView(job.id)}>
        <span className="payment-row-main"><strong>{job.customer}</strong><small>{job.service} · {job.date}{job.archivedAt?' · Archived':''}</small></span>
        <span className="payment-row-balance"><strong>${p.remaining.toFixed(2)} owed</strong><small>${p.paid.toFixed(2)} of ${p.total.toFixed(2)} paid</small></span>
        <span className={'payment-status ' + p.status.toLowerCase().replace(' ', '-')}>{p.status}</span><span className="calendar-open">Details ›</span>
      </button>; })}
    </div> : <Empty/>}
    <div className="section-head"><div><h2>Payment history</h2><p>Individual payments, including transferred historical balances.</p></div><span>{payments.length} entries</span></div>
    {loadingPayments ? <div className="empty">Loading payment history…</div> : payments.length ? <div className="payment-list">{payments.map(item => { const job = jobs.find(entry => entry.id === item.booking_id); return <div className="payment-row" key={item.id}><span className="payment-row-main"><strong>{job?.customer || 'Booking'}</strong><small>{job ? job.service + ' · ' : ''}{item.payment_date || 'Historical date not recorded'} · {item.payment_method}</small>{item.is_historical && <small>Opening balance transferred from previous records</small>}</span><span className="payment-row-balance"><strong>${Number(item.amount).toFixed(2)}</strong></span></div>; })}</div> : <div className="empty">No individual payments recorded yet.</div>}
  </>;
}
function AppointmentSharing({job}){
  const [link,setLink]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [open,setOpen]=useState(false);
  const phone=String(job.phone||'').replace(/[^+\d]/g,'');
  const sms=link?'sms:'+phone+'?&body='+encodeURIComponent("Hi "+job.customer+", here's your appointment link from Dusty's Handy Services! You can review your booking, request changes or send me a message here: "+link+"\n\nThanks for choosing Dusty's! 😊🛠️"):'';
  async function manage(action){
    setBusy(true);setNotice('');
    try{
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user)throw new Error('Please sign in again.');
      if(action==='disable'){
        const {error}=await supabase.from('appointment_links').update({is_active:false}).eq('booking_id',job.id);
        if(error)throw error;
        setLink('');setNotice('Appointment link disabled.');return;
      }
      let {data:record,error}=await supabase.from('appointment_links').select('token,is_active').eq('booking_id',job.id).maybeSingle();
      if(error)throw error;
      if(!record||!record.is_active){
        const result=await supabase.from('appointment_links').upsert({booking_id:job.id,owner_id:user.id,token:crypto.randomUUID(),is_active:true},{onConflict:'booking_id'}).select('token,is_active').single();
        if(result.error)throw result.error;
        record=result.data;
      }
      const url=new URL(window.location.pathname,window.location.origin);
      url.hash='appointment='+record.token;
      setLink(url.href);
    }catch(error){setNotice(error.message||'Could not prepare appointment link.');}finally{setBusy(false);}
  }
  return <section className="panel details-panel" style={{margin:'12px 0',overflowWrap:'anywhere'}}>
    <button className="secondary" onClick={()=>setOpen(v=>!v)}>{open?'Hide appointment sharing':'Manage appointment link'}</button>
    {open&&<><h3>Customer appointment link</h3><small>Share one secure link for current appointment details and customer requests.</small><div className="modal-actions"><button className="primary" disabled={busy} onClick={()=>manage('get')}>{busy?'Working…':'Get appointment link'}</button><button className="secondary" disabled={busy} onClick={()=>{if(window.confirm('Disable the existing appointment link?'))manage('disable');}}>Disable link</button></div>
    {link&&<div style={{marginTop:12}}><a href={link} target="_blank" rel="noreferrer">Open customer appointment</a><p style={{display:'block',userSelect:'text'}}>{link}</p><div className="modal-actions">{phone&&<a className="primary" href={sms}>Text appointment link</a>}<button className="secondary" onClick={()=>navigator.clipboard.writeText(link).then(()=>setNotice('Link copied.')).catch(()=>setNotice('Copy unavailable. Select the link above to copy it.'))}>Copy link</button></div></div>}{notice&&<small role="status">{notice}</small>}</>}
  </section>;
}

function BookingDetails(props) {
  return props.job.archivedAt ? <ArchivedWorkCardDetails {...props}/> : <ActiveBookingDetails {...props}/>;
}

function ActiveBookingDetails({onVisit,job, onBack, backLabel='Back to bookings', onRemoveWorkCard, onStatus, onPayment, onMileage, onSaveExpense, expenses = [], tips = [], payments = [], onSaveTip, onComplete, onPropose, inventoryItems = [], materials = [], onAddMaterial, onChangeMaterial, onFilterAccounting}) {
  const multiVisit=Boolean(job.visits?.length);
  const openVisits=job.visits?.some(v=>!v.completed);
  const [showInvoice, setShowInvoice] = useState(false);
  const [showRemoval, setShowRemoval] = useState(false);
  const [invoiceBusy,setInvoiceBusy]=useState(false);
  const [invoiceNotice,setInvoiceNotice]=useState('');
  const manageInvoice=async(action)=>{
    setInvoiceBusy(true);setInvoiceNotice('');
    try {
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user) throw new Error('Please sign in again.');
      if(action==='revoke'){
        const {error}=await supabase.from('invoice_links').update({is_active:false}).eq('booking_id',job.id);
        if(error)throw error;
        setInvoiceNotice('Invoice link disabled.');return;
      }
      let {data:link,error}=await supabase.from('invoice_links').select('token,is_active').eq('booking_id',job.id).maybeSingle();
      if(error)throw error;
      if(!link||!link.is_active){
        const token=crypto.randomUUID();
        const result=await supabase.from('invoice_links').upsert({booking_id:job.id,owner_id:user.id,token,is_active:true},{onConflict:'booking_id'}).select('token,is_active').single();
        if(result.error)throw result.error;
        link=result.data;
      }
      const url=new URL(window.location.pathname,window.location.origin);
      url.hash='invoice='+link.token;
      const message="Thanks for choosing Dusty's Handy Services! I appreciate your business. Here's your invoice: "+url.href+"\n\nIf you ever need a hand again, I'd be happy to help! 😊🛠️";
      setInvoiceNotice(url.href);
      if(action==='send')window.location.href='sms:'+String(job.phone||'').replace(/[^+\d]/g,'')+'?&body='+encodeURIComponent(message);
    }catch(e){setInvoiceNotice(e.message||'Could not prepare invoice.');}finally{setInvoiceBusy(false);}
  };

  const [showCompletionMessage, setShowCompletionMessage] = useState(false);
  const [mileageInput, setMileageInput] = useState(job.businessMiles ? String(job.businessMiles) : '');
  const [oneWayInput, setOneWayInput] = useState(job.estimatedOneWayMiles == null ? '' : String(job.estimatedOneWayMiles));
  const [savingMileage, setSavingMileage] = useState(false);
  const [completionMiles, setCompletionMiles] = useState('');
  const [savingCompletion, setSavingCompletion] = useState(false);
  const savedRoundTrip = estimatedRoundTrip(job.estimatedOneWayMiles);
  const editingEstimate = job.mileageEstimateAvailable && job.status !== 'Completed' && !multiVisit;
  const previewRoundTrip = validMileage(oneWayInput) && Number(oneWayInput) <= 500000 ? estimatedRoundTrip(oneWayInput) : null;
  useEffect(() => {
    setMileageInput(job.businessMiles ? String(job.businessMiles) : '');
    setOneWayInput(job.estimatedOneWayMiles == null ? '' : String(job.estimatedOneWayMiles));
  }, [job.id, job.businessMiles, job.estimatedOneWayMiles]);
  const openCompletion = () => {
    setCompletionMiles(multiVisit ? String(job.businessMiles||0) : job.businessMiles > 0 ? String(job.businessMiles) : savedRoundTrip != null ? String(savedRoundTrip) : '');
    setShowCompletionMessage(true);
  };
  const finishCompletion = async () => {
    if (savingCompletion || (completionMiles !== '' && !validMileage(completionMiles))) return;
    if (completionMiles === '' && (savedRoundTrip != null || job.businessMiles > 0)) return;
    setSavingCompletion(true);
    try {
      const ok = await onComplete(job.id, completionMessage, completionMiles === '' ? undefined : completionMiles);
      if (ok) setShowCompletionMessage(false);
    } finally { setSavingCompletion(false); }
  };
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [lastPaymentAmount, setLastPaymentAmount] = useState(0);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentReceiptReady, setPaymentReceiptReady] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [expenseCategory, setExpenseCategory] = useState('Materials');
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseReceipt, setExpenseReceipt] = useState(null);
  const [savingExpense, setSavingExpense] = useState(false);
  const [tipAmount, setTipAmount] = useState('');
  const [tipDate, setTipDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [tipMethod, setTipMethod] = useState('Cash');
  const [tipType, setTipType] = useState('Additional tip');
  const [savingTip, setSavingTip] = useState(false);
  const [materialItemId, setMaterialItemId] = useState('');
  const [materialSource,setMaterialSource] = useState('purchase');
  const [materialName,setMaterialName] = useState('');
  const [materialCost,setMaterialCost] = useState('');
  const [materialPrice,setMaterialPrice] = useState('');
  const [materialQuantity, setMaterialQuantity] = useState('1');
  const [chargeCustomer, setChargeCustomer] = useState(true);
  const [savingMaterial, setSavingMaterial] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState(null);
  const [editMaterialQuantity, setEditMaterialQuantity] = useState('1');
  const [editMaterialCharge, setEditMaterialCharge] = useState(true);
  const [savingMaterialChange, setSavingMaterialChange] = useState(false);
  const [completionMessage, setCompletionMessage] = useState("Hi " + job.customer + ", thanks for choosing Dusty's Handy Services! Your " + job.service + " has been completed. Final total: $" + Number(job.price || 0).toFixed(2) + ". We appreciate your business and hope to help you again!");
  const pending = job.status === 'Needs approval';
  const awaiting = job.status === 'Awaiting customer approval';
  const amountPaid = Math.min(Number(job.price || 0), Math.max(0, Number(job.amountPaid || 0)));
  const remaining = Math.max(0, Number(job.price || 0) - amountPaid);
  const paymentLabel = amountPaid <= 0 ? 'Unpaid' : remaining <= 0 ? 'Paid' : 'Partially paid';
  const saveMileage = async (clear = false) => {
    setSavingMileage(true);
    try {
      const mode = editingEstimate ? 'estimate' : 'actual';
      const value = clear ? null : editingEstimate ? oneWayInput : mileageInput;
      const ok = await onMileage(job.id, value, mode);
      if (ok && clear) setOneWayInput('');
    } finally { setSavingMileage(false); }
  };
  const savePayment = async () => {
    setSavingPayment(true);
    const saved = await onPayment({ booking_id: job.id, amount: paymentAmount, payment_date: paymentDate, payment_method: paymentMethod });
    setSavingPayment(false);
    setPaymentReceiptReady(Boolean(saved));
    if (saved) { setLastPaymentAmount(Number(paymentAmount)); setPaymentAmount(''); }
  };
  const saveJobExpense = async event => {
    event.preventDefault();
    if (!Number(expenseAmount) || Number(expenseAmount) <= 0 || !expenseDate) return;
    setSavingExpense(true);
    const saved = await onSaveExpense({ booking_id: job.id, amount: expenseAmount, expense_date: expenseDate, category: expenseCategory, description: expenseDescription, receipt_file: expenseReceipt });
    setSavingExpense(false);
    if (saved) { setExpenseAmount(''); setExpenseDescription(''); setExpenseReceipt(null); const input = document.getElementById('job-expense-receipt'); if (input) input.value = ''; }
  };
  const jobExpenses = expenses.filter(item => item.booking_id === job.id).sort((a, b) => String(b.expense_date).localeCompare(String(a.expense_date)));
  const jobTips = tips.filter(item => item.booking_id === job.id).sort((a, b) => String(b.tip_date).localeCompare(String(a.tip_date)));
  const jobTipTotal = jobTips.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const jobMaterials = materials.filter(item => item.booking_id === job.id);
  const selectedMaterialItem = inventoryItems.find(item => item.id === materialItemId);
  const materialQty = Number(materialQuantity);
  const materialChargePreview = chargeCustomer && selectedMaterialItem && materialQty > 0 ? Number(selectedMaterialItem.selling_price || 0) * materialQty : 0;
  const saveJobMaterial = async event => {
    event.preventDefault();
    if ((materialSource === 'inventory' ? !materialItemId : !materialName.trim() || (materialSource==='purchase'&&(materialCost === '' || (chargeCustomer && materialPrice === '')))) || !Number.isFinite(materialQty) || materialQty <= 0) return;
    setSavingMaterial(true);
    const saved = await onAddMaterial({booking_id:job.id,inventory_item_id:materialSource==='inventory'?materialItemId:null,item_name:materialName,unit_cost:materialSource==='customer'?0:materialCost,unit_price:materialSource==='customer'?0:materialPrice,quantity:materialQty,charge_customer:materialSource==='customer'?false:chargeCustomer,source:materialSource});
    setSavingMaterial(false);
    if (saved) { setMaterialQuantity('1'); setMaterialItemId(''); setChargeCustomer(true); setMaterialName('');setMaterialCost('');setMaterialPrice(''); }
  };
  const saveJobTip = async event => {
    event.preventDefault();
    if (!Number(tipAmount) || Number(tipAmount) <= 0 || !tipDate) return;
    setSavingTip(true);
    const saved = await onSaveTip({ booking_id: job.id, amount: tipAmount, tip_date: tipDate, tip_method: tipMethod, tip_type: tipType });
    setSavingTip(false);
    if (saved) { setTipAmount(''); setTipMethod('Cash'); setTipType('Additional tip'); }
  };
  const sendPaymentReceipt = () => {
    if (!job.phone) return;
    const balance = Math.max(0, Number(job.price || 0) - Number(job.amountPaid || 0));
    const message = "Hi " + job.customer + ", thanks! We received $" + lastPaymentAmount.toFixed(2) + " for your " + job.service + ". Remaining balance: $" + balance.toFixed(2) + ". - Dusty's Handy Services";
    const phone = String(job.phone).replace(/[^+\\d]/g, '');
    window.location.href = 'sms:' + phone + '?&body=' + encodeURIComponent(message);
  };
  return <div className="booking-details">
    <button className="text-button back-to-bookings" onClick={onBack}>‹ {backLabel}</button>
    <PageHeading eyebrow="BOOKING DETAILS" title={job.customer || 'Customer booking'} desc={job.service}/>
    <div className="details-status-row"><span className={job.status === 'Completed' ? 'status completed' : job.status === 'Declined' ? 'status declined' : pending || awaiting ? 'status pending' : 'status approved'}>{job.status}</span>{job.proposalStatus && <span className="proposal-status">Revised proposal: {job.proposalStatus === 'awaiting_customer' ? 'Waiting for customer response' : job.proposalStatus === 'accepted' ? 'Accepted by customer' : 'Declined by customer'}</span>}</div>
    {(job.status==='Approved'||job.status==='Completed')&&<VisitPanel key={'visits-'+job.id} job={job} onVisit={onVisit}/>}
    {job.status==='Approved'&&<AppointmentSharing key={job.id} job={job}/>}
    <HomeMaintenancePanel key={'home-job-'+job.id+'-'+(job.businessCustomerId||'unlinked')} customerId={job.businessCustomerId} address={job.address} bookingId={job.id} inventoryItems={inventoryItems} materials={materials} onFilterAccounting={onFilterAccounting} initiallyOpen={/filter/i.test(job.service||'')}/>
    <button className="primary" onClick={()=>setShowInvoice(v=>!v)}>{showInvoice?'Hide invoice':'View invoice'}</button>
    {showInvoice && <section className="panel details-panel" style={{margin:'12px 0',overflowWrap:'anywhere'}}>
      <h3>Dusty's Handy Services</h3><small>Invoice preview · {paymentLabel}</small>
      <p><b>Customer</b><span>{job.customer}</span></p>
      <p><b>Job address</b><span>{job.address || 'Not provided'}</span></p>
      <p><b>Service date</b><span>{job.rawDate || job.date}</span></p>
      <hr/>
      <p><b>{job.service} · Service &amp; adjustments</b><span>${(Number(job.price || 0)-jobMaterials.reduce((sum,item)=>sum+Number(item.customer_charge||0),0)).toFixed(2)}</span></p>
      {jobMaterials.map(item=><p key={item.id}><span>{item.item_name} · Qty {Number(item.quantity)}</span><strong>{Number(item.customer_charge||0)===0?'Included':'$'+Number(item.customer_charge).toFixed(2)}</strong></p>)}
      <hr/>
      <p><b>Job total</b><strong>${Number(job.price||0).toFixed(2)}</strong></p>
      <p><b>Payments received</b><span>${amountPaid.toFixed(2)}</span></p>
      <p><b>Remaining balance</b><strong>${remaining.toFixed(2)}</strong></p>
      <small>Thank you for supporting a local small business! This preview reflects the current work card.</small>
      <div className="details-contact-actions" style={{flexWrap:'wrap',marginTop:12}}>
        <button className="primary" disabled={invoiceBusy||!job.phone} onClick={()=>manageInvoice('send')}>Send invoice</button>
        <button className="secondary" disabled={invoiceBusy} onClick={()=>manageInvoice('link')}>Get invoice link</button>
        <button className="secondary" disabled={invoiceBusy} onClick={()=>{if(window.confirm('Disable the existing customer invoice link?'))manageInvoice('revoke');}}>Disable link</button>
      </div>
      {invoiceNotice&&<div style={{marginTop:12,overflowWrap:'anywhere'}}>{invoiceNotice.startsWith('https://')?<><a href={invoiceNotice} target="_blank" rel="noreferrer">Open customer invoice</a><p style={{display:'block',userSelect:'text'}}>{invoiceNotice}</p><button className="secondary" onClick={()=>navigator.clipboard.writeText(invoiceNotice).catch(()=>setInvoiceNotice('Copy unavailable. Use Get invoice link to try again.'))}>Copy link</button></>:<small role="status">{invoiceNotice}</small>}</div>}

    </section>}
    <div className="details-grid">
      <section className="panel details-panel"><h3>Appointment</h3><p><b>Service</b><span>{job.service}</span></p><p><b>Date</b><span>{job.rawDate || job.date}</span></p><p><b>Time</b><span>{job.time}</span></p><p><b>Duration</b><span>{job.duration ? job.duration + ' hours' : 'Quote required'}</span></p><p><b>Price</b><span>{job.price ? '$' + Number(job.price).toFixed(2) : 'Quote required'}</span></p><p><b>Booking type</b><span>{job.type}</span></p></section>
      <section className="panel details-panel"><h3>Customer contact</h3><p><b>Preferred contact</b><span>{(job.contactPreferences || []).join(', ') || 'Not specified'}</span></p><p><b>Name</b><span>{job.customer}</span></p><p><b>Phone</b><span>{job.phone || 'Not provided'}</span></p><p><b>Email</b><span>{job.email || 'Not provided'}</span></p><p><b>Job address</b><span>{job.address || 'Not provided'}</span></p><div className="details-contact-actions">{job.phone && <><a className="secondary" href={'tel:' + job.phone}><Phone size={15}/> Call</a><a className="secondary" href={'sms:' + job.phone}>Text</a></>}</div></section>
      <section className="panel details-panel"><h3>Business mileage</h3>
        <p><b>Recorded miles</b><strong>{Number(job.businessMiles || 0).toLocaleString('en-US', {maximumFractionDigits:2})} mi</strong></p>
        {String(job.address || '').trim() ? <>
          <div className="details-contact-actions" style={{flexWrap:'wrap',margin:'8px 0'}}>
            <a className="secondary" style={{textDecoration:'none'}} href={'https://maps.apple.com/directions?destination='+encodeURIComponent(String(job.address || '').trim())+'&mode=driving'} target="_blank" rel="noopener noreferrer"><MapPin size={15}/> Apple Maps</a>
            <a className="secondary" style={{textDecoration:'none'}} href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(String(job.address || '').trim())+'&travelmode=driving'} target="_blank" rel="noopener noreferrer"><MapPin size={15}/> Google Maps</a>
          </div>
          <small className="payment-help">Check the driving distance in Maps. Choose Home or another starting point if needed, then enter the mileage below.</small>
        </> : <small className="payment-help">Add a job address to look up driving directions.</small>}
        {multiVisit ? <small className="payment-help">Mileage is calculated from the individual visits above.</small> : editingEstimate ? <>
          <label className="payment-input-label">Estimated one-way miles<input type="number" inputMode="decimal" min="0" max="500000" step="0.01" value={oneWayInput} onChange={event=>setOneWayInput(event.target.value)} placeholder="Example: 12.4"/></label>
          <p><b>Estimated round trip</b><strong>{previewRoundTrip == null ? '—' : previewRoundTrip.toLocaleString('en-US',{maximumFractionDigits:2})+' mi'}</strong></p>
          <p><b>Saved estimate</b><span>{savedRoundTrip == null ? 'Not saved' : savedRoundTrip.toLocaleString('en-US',{maximumFractionDigits:2})+' mi round trip'}</span></p>
          <button className="primary payment-save" onClick={()=>saveMileage()} disabled={savingMileage || previewRoundTrip == null}>{savingMileage ? 'Saving…' : 'Save mileage estimate'}</button>
          {savedRoundTrip != null && <button className="secondary" style={{marginTop:8}} disabled={savingMileage} onClick={()=>saveMileage(true)}>Clear estimate</button>}
          <small className="payment-help">The estimate will be prefilled when you complete the job. Only confirmed business miles count toward mileage totals.</small>
        </> : <>
          {savedRoundTrip != null && <p><b>Original round-trip estimate</b><span>{savedRoundTrip.toLocaleString('en-US',{maximumFractionDigits:2})} mi</span></p>}
          <label className="payment-input-label">Actual total business miles<input type="number" inputMode="decimal" min="0" max="1000000" step="0.01" value={mileageInput} onChange={event=>setMileageInput(event.target.value)} placeholder="Example: 24.8"/></label>
          <button className="primary payment-save" onClick={()=>saveMileage()} disabled={savingMileage || !validMileage(mileageInput)}>{savingMileage ? 'Saving…' : 'Save mileage'}</button>
          <small className="payment-help">Enter the total miles actually driven for this job, including the return trip if applicable. You can update it later.</small>
        </>}
      </section>
      <section className="panel details-panel details-wide"><h3>Materials &amp; products</h3>
        <p className="payment-help">Record purchases, use stock from inventory, or record customer-supplied items. Material cost is tracked as COGS; do not also enter the same purchase as a job expense. Charged items are added to the customer’s job total; included items are recorded without an extra charge.</p>
        {jobMaterials.length > 0 && <div className="job-expense-history">{jobMaterials.map(item => <div key={item.id} className="job-material-entry"><p><span>{item.item_name} · Qty {Number(item.quantity)} · Cost ${((Number(item.unit_cost || 0) * Number(item.quantity || 0))).toFixed(2)}{item.notes==='Purchased for job'?' · Purchased & used':''} · {item.notes==='Customer supplied'?'Customer supplied':Number(item.customer_charge || 0) > 0 ? 'Charged' : 'Included'}</span><strong>${Number(item.customer_charge || 0).toFixed(2)}</strong></p>{item.filter_history_id?<p className="payment-help">Managed by The Great Filter Hunt. Edit or delete the service there.</p>:editingMaterialId === item.id ? <div className="job-material-edit"><label className="payment-input-label">Quantity<input type="number" min="0.01" step="0.01" value={editMaterialQuantity} onChange={event => setEditMaterialQuantity(event.target.value)}/></label><label className="payment-input-label" style={{display:'flex',alignItems:'center',gap:10}}><input type="checkbox" checked={editMaterialCharge} disabled={item.notes==='Customer supplied'} onChange={event => setEditMaterialCharge(event.target.checked)} style={{width:18,height:18}}/> Charge customer at saved selling price</label><div className="details-contact-actions"><button className="primary payment-save" disabled={savingMaterialChange || !Number.isFinite(Number(editMaterialQuantity)) || Number(editMaterialQuantity) <= 0} onClick={async()=>{setSavingMaterialChange(true);const ok=await onChangeMaterial(item.id,'edit',{quantity:editMaterialQuantity,charge_customer:editMaterialCharge});setSavingMaterialChange(false);if(ok)setEditingMaterialId(null);}}>{savingMaterialChange?'Saving…':'Save changes'}</button><button className="secondary" onClick={()=>setEditingMaterialId(null)} disabled={savingMaterialChange}>Cancel</button></div></div> : <div className="details-contact-actions"><button className="secondary" onClick={()=>{setEditingMaterialId(item.id);setEditMaterialQuantity(String(item.quantity));setEditMaterialCharge(Number(item.customer_charge || 0)>0);}}>Edit</button><button className="secondary" onClick={async()=>{if(window.confirm('Remove this material from the job? Any customer charge will be removed and inventory stock restored if applicable.')){setSavingMaterialChange(true);await onChangeMaterial(item.id,'remove');setSavingMaterialChange(false);}}} disabled={savingMaterialChange}>Remove</button></div>}</div>)}</div>}
        <form onSubmit={saveJobMaterial}>
          <label className="payment-input-label">Material source<select value={materialSource} onChange={e=>setMaterialSource(e.target.value)}><option value="purchase">Purchase &amp; use immediately</option><option value="inventory">Use from inventory</option><option value="customer">Customer supplied (no product charge)</option></select></label>
          {materialSource==='customer'?<label className="payment-input-label">Customer-supplied material<input required value={materialName} onChange={e=>setMaterialName(e.target.value)} placeholder="Filter model or product name"/></label>:materialSource==='purchase'?<><label className="payment-input-label">Material name<input required value={materialName} onChange={e=>setMaterialName(e.target.value)}/></label><label className="payment-input-label">Your cost per unit ($)<input required type="number" min="0" step="0.01" value={materialCost} onChange={e=>setMaterialCost(e.target.value)}/></label><label className="payment-input-label">Customer price per unit ($)<input required={chargeCustomer} type="number" min="0" step="0.01" value={materialPrice} onChange={e=>setMaterialPrice(e.target.value)}/></label></>:<label className="payment-input-label">Inventory item<select required value={materialItemId} onChange={event => setMaterialItemId(event.target.value)}><option value="">Choose a product…</option>{inventoryItems.filter(item => Number(item.quantity_on_hand || 0) > 0).map(item => <option key={item.id} value={item.id}>{item.name} · {Number(item.quantity_on_hand)} in stock · ${Number(item.selling_price || 0).toFixed(2)} each</option>)}</select></label>}
          <label className="payment-input-label">Quantity used<input type="number" min="0.01" step="0.01" required value={materialQuantity} onChange={event => setMaterialQuantity(event.target.value)}/></label>
          {materialSource==='customer'?<p className="payment-help">Customer provided this item. No material charge, inventory movement or purchase cost. Labor is priced separately.</p>:<label className="payment-input-label" style={{display:'flex',alignItems:'center',gap:10}}><input type="checkbox" checked={chargeCustomer} onChange={event => setChargeCustomer(event.target.checked)} style={{width:18,height:18}}/> Charge customer for this material</label>}
          {materialSource==='purchase' && <p className="payment-help">Purchased quantity is used on this job; no inventory movement. Cost is tracked in COGS.</p>}{materialSource==='purchase' && <p>Customer charge: ${((chargeCustomer?Number(materialPrice||0):0)*Math.max(0,materialQty)).toFixed(2)}</p>}
          {materialSource==='inventory' && selectedMaterialItem && <p><b>Customer charge:</b> ${materialChargePreview.toFixed(2)} <span className="payment-help">· Product cost: ${(Number(selectedMaterialItem.purchase_cost || 0) * Math.max(0,materialQty)).toFixed(2)}</span></p>}
          <button className="primary payment-save" type="submit" disabled={savingMaterial || materialQty <= 0 || (materialSource==='inventory' && (!selectedMaterialItem || materialQty > Number(selectedMaterialItem.quantity_on_hand || 0)))}>{savingMaterial ? 'Saving…' : 'Add material to job'}</button>
        </form>
        {jobMaterials.length === 0 && <small className="payment-help">No materials have been recorded for this job yet.</small>}
      </section>
      <section className="panel details-panel"><h3>Job expenses</h3>
        {jobExpenses.length > 0 && <div className="job-expense-history">{jobExpenses.map(item => <p key={item.id}><span>{item.category} · {item.expense_date}{item.receiptUrl && <> · <a href={item.receiptUrl} target="_blank" rel="noreferrer">View receipt</a></>}</span><strong>${Number(item.amount).toFixed(2)}</strong></p>)}</div>}
        <form onSubmit={saveJobExpense}>
          <label className="payment-input-label">Expense amount ($)<input type="number" min="0.01" step="0.01" required value={expenseAmount} onChange={event => setExpenseAmount(event.target.value)} placeholder="Example: 24.50"/></label>
          <label className="payment-input-label">Date<input type="date" required value={expenseDate} onChange={event => setExpenseDate(event.target.value)}/></label>
          <label className="payment-input-label">Category<select value={expenseCategory} onChange={event => setExpenseCategory(event.target.value)}>{['Materials','Tools','Supplies','Fuel','Vehicle','Equipment','Other'].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="payment-input-label">Description (optional)<input value={expenseDescription} onChange={event => setExpenseDescription(event.target.value)} placeholder="What did you purchase?"/></label>
          <label className="payment-input-label">Receipt photo (optional)<input id="job-expense-receipt" type="file" accept="image/*" onChange={event => setExpenseReceipt(event.target.files?.[0] || null)}/><small className="payment-help">Choose a photo or take a picture. Maximum 8 MB.</small></label>
          <button className="primary payment-save" type="submit" disabled={savingExpense}>{savingExpense ? 'Saving…' : 'Add expense to this job'}</button>
        </form>
        <small className="payment-help">This expense will automatically be linked to {job.customer}'s {job.service} job and included in your Expenses totals.</small>
      </section>
      <section className="panel details-panel"><h3>Tip tracking</h3>
        <p><b>Tips recorded</b><strong>${jobTipTotal.toFixed(2)}</strong></p>
        {jobTips.length > 0 && <div className="job-expense-history">{jobTips.map(item => <p key={item.id}><span>{item.tip_type} · {item.tip_method} · {item.tip_date}</span><strong>${Number(item.amount).toFixed(2)}</strong></p>)}</div>}
        <form onSubmit={saveJobTip}>
          <label className="payment-input-label">Tip amount ($)<input type="number" min="0.01" step="0.01" required value={tipAmount} onChange={event => setTipAmount(event.target.value)} placeholder="Example: 25.00"/></label>
          <label className="payment-input-label">Tip type<select value={tipType} onChange={event => setTipType(event.target.value)}><option>Additional tip</option><option>Retained refund</option></select></label>
          <label className="payment-input-label">How was it received?<select value={tipMethod} onChange={event => setTipMethod(event.target.value)}>{['Cash','Card','Other'].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="payment-input-label">Date<input type="date" required value={tipDate} onChange={event => setTipDate(event.target.value)}/></label>
          <button className="primary payment-save" type="submit" disabled={savingTip}>{savingTip ? 'Saving…' : 'Save tip'}</button>
        </form>
        <small className="payment-help">Tips are kept separate from service income. A retained refund also reduces this job’s service total. This is internal bookkeeping only; no customer message is sent.</small>
      </section>
      <section className="panel details-panel"><h3>Payment tracking</h3>
        <p><b>Payment status</b><span className={"payment-status " + paymentLabel.toLowerCase().replace(" ", "-")}>{paymentLabel}</span></p>
        <p><b>Job total</b><span>${Number(job.price || 0).toFixed(2)}</span></p>
        <p><b>Amount paid</b><span>${amountPaid.toFixed(2)}</span></p>
        <p><b>Still owed</b><strong>${remaining.toFixed(2)}</strong></p>
        {payments.filter(item => item.booking_id === job.id).length > 0 && <div className="job-expense-history">{payments.filter(item => item.booking_id === job.id).sort((a,b) => String(b.payment_date || '').localeCompare(String(a.payment_date || '')) || String(b.created_at || '').localeCompare(String(a.created_at || ''))).map(item => <p key={item.id}><span>{item.is_historical ? 'Date not recorded · Opening balance' : `${item.payment_date || 'Date not recorded'} · ${item.payment_method}`}</span><strong>${Number(item.amount).toFixed(2)}</strong></p>)}</div>}
        <form onSubmit={event => { event.preventDefault(); savePayment(); }}>
          <label className="payment-input-label">New payment received ($)<input type="number" min="0.01" max={remaining} step="0.01" required value={paymentAmount} onChange={event => { setPaymentAmount(event.target.value); setPaymentReceiptReady(false); }} placeholder="Example: 50.00"/></label>
          <label className="payment-input-label">Payment date<input type="date" required value={paymentDate} onChange={event => setPaymentDate(event.target.value)}/></label>
          <label className="payment-input-label">Payment method<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}>{['Cash','Card','Check','Bank transfer','Other'].map(value => <option key={value}>{value}</option>)}</select></label>
          <button className="primary payment-save" type="submit" disabled={savingPayment || remaining <= 0}>{savingPayment ? "Saving…" : "Record payment"}</button>
        </form>
        {paymentReceiptReady && job.phone && <button className="secondary payment-save" onClick={sendPaymentReceipt}>Text payment receipt (optional)</button>}
        <small className="payment-help">Each entry records one payment with its own date and method. The booking balance updates automatically. Historical payments keep their dates blank when the original date was not recorded. No message is sent unless you choose to text the receipt.</small>
      </section>
      <section className="panel details-panel details-wide"><h3>Job details</h3><p className="details-notes">{job.notes ? renderNotesWithLinks(job.notes) : 'No additional job details provided.'}</p>{job.photoUrls?.length > 0 && <div className="details-photos">{job.photoUrls.map((url,index)=><a key={index} href={url} target="_blank" rel="noreferrer">View attached photo {index+1}</a>)}</div>}</section>
    </div>
    <div className="details-actions"><h3>Booking actions</h3><div className="details-action-buttons">{pending && <><button className="primary" onClick={() => onStatus(job.id,'Approved')}><Check size={16}/> Approve booking</button><button className="secondary" onClick={() => onStatus(job.id,'Declined')}><X size={16}/> Decline booking</button></>}{(pending || awaiting) && <button className="secondary" onClick={() => onPropose(job)}>Adjust &amp; Send revised proposal</button>}{job.status === 'Approved' && <button className="secondary" onClick={()=>onPropose(job)}>{multiVisit?'Reschedule initial appointment':'Reschedule appointment'}</button>}{job.status === 'Approved' && !showCompletionMessage && <button className="primary" disabled={openVisits||job.visitsUnavailable} onClick={openCompletion}><Check size={16}/> Mark job completed</button>}</div>{openVisits&&<small className="payment-help">Complete each visit before closing the work card.</small>}{showCompletionMessage && <div className="completion-message-panel"><h3>Thank the customer</h3><p>Confirm the business mileage and personalize the text before opening Messages.</p><label className="payment-input-label">Total business miles actually driven<input type="number" inputMode="decimal" min="0" max="1000000" step="0.01" value={completionMiles} readOnly={multiVisit} onChange={event=>setCompletionMiles(event.target.value)} placeholder="Optional if no estimate"/></label><small className="payment-help">{multiVisit ? 'Total from recorded visits. Edit individual visits to correct mileage.' : job.businessMiles > 0 ? 'Previously recorded mileage is prefilled. Correct it if needed.' : savedRoundTrip != null ? 'Your saved round-trip estimate is prefilled. Adjust it to match your actual travel, or enter 0 if no miles were driven.' : 'Enter actual mileage if applicable, or leave blank if none is recorded.'}</small><textarea rows="5" value={completionMessage} onChange={event => setCompletionMessage(event.target.value)}/><div className="details-action-buttons"><button className="secondary" disabled={savingCompletion} onClick={() => setShowCompletionMessage(false)}>Cancel</button><button className="primary" disabled={savingCompletion || (completionMiles === '' ? savedRoundTrip != null || job.businessMiles > 0 : !validMileage(completionMiles))} onClick={finishCompletion}><Check size={16}/>{savingCompletion ? 'Saving…' : 'Mark completed & open text'}</button></div><small>Messages will open with this text ready. You’ll review it and tap Send.</small></div>}</div>
    {onRemoveWorkCard && <div style={{display:'flex',justifyContent:'flex-end',marginTop:16,paddingTop:12,borderTop:'1px solid #e8ece8'}}><button type="button" className="secondary" style={{color:'#9f3535',background:'#f9eeee'}} onClick={()=>setShowRemoval(true)}><Trash2 size={16}/> Delete work card</button></div>}
    {showRemoval && <RemoveWorkCardModal job={job} onClose={()=>setShowRemoval(false)} onConfirm={(reason,details)=>onRemoveWorkCard(job,reason,details)}/>}
  </div>;
}

const workCardRemovalReasons = [
  { value:'error', label:'Created in error' },
  { value:'test', label:'Test booking' },
  { value:'other', label:'Other' }
];

function workCardRemovalLabel(reason) {
  // Replacement records retain their database reason code for the existing transaction.
  return workCardRemovalReasons.find(entry=>entry.value===(reason==='replacement'?'error':reason))?.label || 'Reason not recorded';
}

function RemoveWorkCardModal({job,onClose,onConfirm,initialReason='',initialReplacement=false}) {
  const [reason,setReason]=useState(initialReason);
  const [createReplacement,setCreateReplacement]=useState(initialReplacement);
  const [details,setDetails]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const requestInFlight=useRef(false);
  const availableReasons=workCardRemovalReasons.filter(entry=>!job.archivedAt||entry.value!=='other');
  const replacement=reason==='error'&&createReplacement;
  const archive=reason==='other';
  const valid=availableReasons.some(entry=>entry.value===reason) && (!archive||details.trim().length>0) && confirmed;
  const submit=async event=>{
    event.preventDefault();
    if(requestInFlight.current||!valid)return;
    requestInFlight.current=true;setBusy(true);setError('');
    try {
      await onConfirm(replacement?'replacement':reason,details.trim());
    } catch (err) {
      requestInFlight.current=false;setBusy(false);
      setError(err?.message||'Could not confirm the operation. Check your work cards and deletion history before retrying.');
    }
  };
  return <div className="modal-backdrop" onMouseDown={event=>{if(!busy&&event.target===event.currentTarget)onClose();}}>
    <form className="modal" role="dialog" aria-modal="true" aria-labelledby="remove-work-card-title" onSubmit={submit}>
      <div className="modal-head"><div><h2 id="remove-work-card-title">{replacement?'Replace work card':archive?'Archive work card':'Delete work card'}</h2><p style={{margin:'6px 0 0',fontSize:13}}>{job.customer} · {job.service}</p></div><button type="button" className="icon-button" aria-label="Close" disabled={busy} onClick={onClose}><X/></button></div>
      <label>Reason (required)<select required value={reason} disabled={busy} onChange={event=>{setReason(event.target.value);setCreateReplacement(false);setConfirmed(false);setError('');}}><option value="">Choose a reason</option>{availableReasons.map(entry=><option key={entry.value} value={entry.value}>{entry.label}</option>)}</select></label>
      {reason==='error'&&<label style={{display:'flex',alignItems:'flex-start',gap:10,fontSize:13,lineHeight:1.4}}><input type="checkbox" checked={createReplacement} disabled={busy} onChange={event=>{setCreateReplacement(event.target.checked);setConfirmed(false);setError('');}} style={{width:20,height:20,flex:'0 0 20px',margin:0}}/><span>Create a replacement work card</span></label>}
      <label>{reason==='other'?'Explain your reason (required)':'Additional notes (optional)'}<textarea rows="3" maxLength={2000} required={reason==='other'} value={details} disabled={busy} onChange={event=>setDetails(event.target.value)} placeholder={archive?'Why are you archiving this work card?':'Add any useful details for your history.'}/></label>
      {reason&&<>
        <div style={{background:replacement||archive?'#eef4ef':'#fff3ee',border:'1px solid '+(replacement||archive?'#dce6dc':'#ecd4c9'),borderRadius:8,padding:12,marginBottom:14,fontSize:13,lineHeight:1.5}}>
          {archive?<><strong>The card will be archived, not deleted.</strong><p style={{margin:'5px 0 0'}}>It will leave your active bookings and calendar. Payments, tips, expenses, materials, mileage and inventory activity are retained. Old customer links are disabled. You can restore, permanently delete or replace the card later from history.</p></>:replacement?<><strong>A fresh card will be created.</strong><p style={{margin:'5px 0 0'}}>Job details, photos, payments, tips, expenses, materials and mileage transfer. Inventory stays unchanged. Old appointment and invoice links and proposals become unavailable. The new card needs approval.</p></>:<><strong>This permanently removes the work card.</strong><p style={{margin:'5px 0 0'}}>Associated payments, tips, expenses, materials, mileage, proposals and messages will be removed, stock used from inventory will be restored, and old customer links will stop working. This does not issue any refunds or send a customer message.</p></>}
          <p style={{margin:'8px 0 0'}}>The customer profile and a private deletion history entry are kept.</p>
        </div>
        <label style={{display:'flex',alignItems:'flex-start',gap:10,fontSize:12,lineHeight:1.4}}><input required type="checkbox" checked={confirmed} disabled={busy} onChange={event=>setConfirmed(event.target.checked)} style={{width:20,height:20,flex:'0 0 20px',margin:0}}/><span>{archive?'I understand the card will be archived and its old customer links will stop working.':replacement?'I understand the original card and old links will be removed.':'I understand this removes the associated business records and cannot be undone here.'}</span></label>
      </>}
      {error&&<p role="alert" style={{color:'#a12d2d',fontSize:13,overflowWrap:'anywhere'}}>{error}</p>}
      <div className="modal-actions"><button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" className="primary" style={replacement||archive?undefined:{background:'#9f3535'}} disabled={busy||!valid}>{busy?'Saving…':archive?'Archive work card':replacement?'Create replacement':'Permanently delete work card'}</button></div>
    </form>
  </div>;
}

function ArchivedWorkCardDetails({job,onBack,backLabel='Back to bookings',onRestoreWorkCard,onRemoveWorkCard,recordsLoading,expenses=[],tips=[],payments=[],materials=[]}) {
  const [reasonDetails,setReasonDetails]=useState('');
  const [mode,setMode]=useState('');
  const [restoring,setRestoring]=useState(false);
  const [error,setError]=useState('');
  const restoreInFlight=useRef(false);
  useEffect(()=>{
    let active=true;
    setReasonDetails('');
    if(job.archiveHistoryId) supabase.from('work_card_deletion_history')
      .select('reason_details').eq('id',job.archiveHistoryId).maybeSingle()
      .then(({data})=>{if(active)setReasonDetails(data?.reason_details||'');})
      .catch(()=>{});
    return ()=>{active=false;};
  },[job.archiveHistoryId]);
  const restore=async()=>{
    if(restoreInFlight.current||!onRestoreWorkCard)return;
    if(!window.confirm('Restore this work card to your bookings? Existing customer links will remain disabled.'))return;
    restoreInFlight.current=true;setRestoring(true);setError('');
    try{await onRestoreWorkCard(job);}
    catch(err){restoreInFlight.current=false;setRestoring(false);setError(err?.message||'Could not confirm restoration. Check bookings before retrying.');}
  };
  const money=value=>Number(value||0).toLocaleString('en-US',{style:'currency',currency:'USD'});
  const jobPayments=payments.filter(entry=>entry.booking_id===job.id);
  const jobTips=tips.filter(entry=>entry.booking_id===job.id);
  const jobExpenses=expenses.filter(entry=>entry.booking_id===job.id);
  const jobMaterials=materials.filter(entry=>entry.booking_id===job.id);
  return <div className="booking-details">
    <button type="button" className="text-button back-to-bookings" onClick={onBack}>‹ {backLabel}</button>
    <PageHeading eyebrow="ARCHIVED WORK CARD" title={job.customer||'Customer booking'} desc={job.service}/>
    <section className="panel" style={{marginBottom:16}}>
      <div className="panel-title"><div><h3>Archived {job.archivedAt?new Date(job.archivedAt).toLocaleDateString():''}</h3><p>Removed from the active schedule. Financial records and inventory have been retained.</p></div><span className="status pending">Archived</span></div>
      {reasonDetails&&<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontSize:13}}><strong>Reason:</strong> {reasonDetails}</p>}
      <div className="details-action-buttons" style={{marginTop:12}}>
        <button type="button" className="primary" disabled={restoring||recordsLoading} onClick={restore}>{restoring?'Restoring…':'Restore work card'}</button>
        <button type="button" className="secondary" disabled={restoring||recordsLoading} onClick={()=>setMode('replacement')}>Create replacement</button>
        <button type="button" className="secondary" style={{color:'#9f3535',background:'#f9eeee'}} disabled={restoring||recordsLoading} onClick={()=>setMode('delete')}><Trash2 size={16}/> Permanently delete</button>
      </div>
      {recordsLoading&&<small className="payment-help">Loading associated business records…</small>}
      {error&&<p role="alert" style={{color:'#9f3535',fontSize:13}}>{error}</p>}
      <small className="payment-help">Restore or replace to resume editing. Existing customer links do not automatically reactivate.</small>
    </section>
    <div className="details-grid">
      <section className="panel details-panel">
        <h3>Appointment</h3>
        <p><b>Original status</b><span>{job.status}</span></p>
        <p><b>Service</b><span>{job.service}</span></p>
        <p><b>Date and time</b><span>{job.rawDate||job.date} · {job.time}</span></p>
        <p><b>Duration</b><span>{job.duration?job.duration+' hours':'Quote required'}</span></p>
        <p><b>Address</b><span>{job.address||'Not provided'}</span></p>
        <p><b>Business mileage</b><strong>{Number(job.businessMiles||0).toLocaleString()} mi</strong></p>
      </section>
      <section className="panel details-panel"><h3>Customer contact</h3>
        <p><b>Name</b><span>{job.customer}</span></p><p><b>Phone</b><span>{job.phone||'Not provided'}</span></p><p><b>Email</b><span>{job.email||'Not provided'}</span></p><p><b>Preferred contact</b><span>{(job.contactPreferences||[]).join(', ')||'Not specified'}</span></p>
      </section>
      <section className="panel details-panel"><h3>Payment history</h3>
        <p><b>Job total</b><strong>{money(job.price)}</strong></p><p><b>Amount paid</b><strong>{money(job.amountPaid)}</strong></p><p><b>Remaining balance</b><strong>{money(Math.max(0,Number(job.price||0)-Number(job.amountPaid||0)))}</strong></p>
        {jobPayments.map(item=><p key={item.id}><span>{item.payment_date||'Opening balance'} · {item.payment_method||'Not recorded'}</span><strong>{money(item.amount)}</strong></p>)}
      </section>
      <section className="panel details-panel"><h3>Tips and expenses</h3>
        <p><b>Total tips</b><strong>{money(jobTips.reduce((sum,item)=>sum+Number(item.amount||0),0))}</strong></p>
        {jobTips.map(item=><p key={item.id}><span>{item.tip_date||''} · {item.tip_method||'Tip'}</span><strong>{money(item.amount)}</strong></p>)}
        <p><b>Total expenses</b><strong>{money(jobExpenses.reduce((sum,item)=>sum+Number(item.amount||0),0))}</strong></p>
        {jobExpenses.map(item=><p key={item.id}><span>{item.category||'Expense'} · {item.expense_date||''}{item.receiptUrl&&<> · <a href={item.receiptUrl} target="_blank" rel="noreferrer">Receipt</a></>}</span><strong>{money(item.amount)}</strong></p>)}
      </section>
      <section className="panel details-panel details-wide"><h3>Materials &amp; products</h3>
        {jobMaterials.length?jobMaterials.map(item=><p key={item.id}><span>{item.item_name} · Qty {Number(item.quantity||0)} · {item.inventory_item_id?'From inventory':'Purchased for job'}</span><strong>{money(item.customer_charge)} charged</strong></p>):<small className="payment-help">{recordsLoading?'Loading materials…':'No materials recorded.'}</small>}
        <p><b>Material charges</b><strong>{money(jobMaterials.reduce((sum,item)=>sum+Number(item.customer_charge||0),0))}</strong></p>
        <p><b>Material costs</b><strong>{money(jobMaterials.reduce((sum,item)=>sum+Number(item.unit_cost||0)*Number(item.quantity||0),0))}</strong></p>
      </section>
      <section className="panel details-panel details-wide"><h3>Job details</h3><p className="details-notes">{job.notes?renderNotesWithLinks(job.notes):'No additional job details provided.'}</p>
        {job.photoUrls?.length>0&&<div className="details-photos">{job.photoUrls.map((url,index)=><a key={index} href={url} target="_blank" rel="noreferrer">View attached photo {index+1}</a>)}</div>}
      </section>
    </div>
    {mode&&<RemoveWorkCardModal job={job} initialReason={mode==='replacement'?'error':''} initialReplacement={mode==='replacement'} onClose={()=>setMode('')} onConfirm={(reason,details)=>onRemoveWorkCard(job,reason,details)}/>}
  </div>;
}

function DeletedWorkCardHistory({jobs,jobsLoading,onBack,onView}) {
  const [records,setRecords]=useState([]);
  const [page,setPage]=useState(0);
  const [more,setMore]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  const pageSize=25;
  useEffect(()=>{
    let active=true;
    setLoading(true);setError('');
    supabase.from('work_card_deletion_history')
      .select('id,booking_id,replacement_booking_id,customer_name,service,booking_date,reason,reason_details,summary,deleted_at,action_type')
      .order('deleted_at',{ascending:false}).order('id',{ascending:false})
      .range(page*pageSize,(page+1)*pageSize)
      .then(({data,error})=>{
        if(!active)return;
        if(error){setError('Could not load deletion history. Please try again.');setRecords([]);setMore(false);}
        else {setRecords((data||[]).slice(0,pageSize));setMore((data||[]).length>pageSize);}
        setLoading(false);
      }).catch(()=>{if(active){setError('Could not load deletion history. Please try again.');setLoading(false);}});
    return ()=>{active=false;};
  },[page,retry]);
  const money=value=>Number(value||0).toLocaleString('en-US',{style:'currency',currency:'USD'});
  return <>
    <button type="button" className="text-button back-to-bookings" onClick={onBack}>‹ Back to bookings</button>
    <PageHeading eyebrow="PRIVATE BUSINESS RECORDS" title="Archived & deleted work cards" desc="Review archived cards, deletion reasons and replacement history."/>
    {loading?<div className="empty">Loading history…</div>:error?<div className="empty" role="alert">{error}<button type="button" className="secondary" onClick={()=>setRetry(n=>n+1)}>Try again</button></div>:records.length?records.map(record=>{
      const replacement=Boolean(record.replacement_booking_id);
      const archived=record.action_type==='archived';
      const restored=record.action_type==='restored';
      const currentArchive=archived&&jobs.some(job=>job.id===record.booking_id&&job.archivedAt&&job.archiveHistoryId===record.id);
      const viewId=currentArchive||restored?record.booking_id:record.replacement_booking_id;
      const canView=Boolean(viewId)&&jobs.some(job=>job.id===viewId);
      const summary=record.summary||{};
      return <section className="panel" key={record.id} style={{marginBottom:12,overflowWrap:'anywhere'}}>
        <div className="panel-title" style={{alignItems:'flex-start',gap:10}}><div><h3>{record.customer_name||'Customer'} · {record.service||'Work card'}</h3><p>{record.booking_date?new Date(record.booking_date+'T12:00:00').toLocaleDateString():'No service date'}</p></div><span className={archived?'status pending':restored||replacement?'status approved':'status declined'}>{archived?'Archived':restored?'Restored':replacement?'Replaced':'Deleted'}</span></div>
        <p style={{fontSize:13,margin:'8px 0'}}><strong>{workCardRemovalLabel(record.reason)}</strong> · {record.deleted_at?new Date(record.deleted_at).toLocaleString():''}</p>
        {record.reason_details&&<p style={{fontSize:13,whiteSpace:'pre-wrap'}}>{record.reason_details}</p>}
        <div className="proposal-review"><p><strong>Job total:</strong> {money(summary.job_total)}</p><p><strong>Recorded payments:</strong> {money(summary.amount_paid)}</p><p><strong>Tips:</strong> {money(summary.tips)} · <strong>Expenses:</strong> {money(summary.expenses)}</p><p><strong>Material charges:</strong> {money(summary.material_charges)} · <strong>Mileage:</strong> {Number(summary.business_miles||0).toLocaleString()} mi</p></div>
        {canView&&<button type="button" className="secondary" onClick={()=>onView(viewId)}>{currentArchive?'Open archived work card':restored?'View restored work card':'View replacement work card'} <ChevronRight size={16}/></button>}
        {archived&&!currentArchive&&!jobsLoading&&<small className="payment-help">This archive is closed. See later history for the outcome.</small>}
        {replacement&&!canView&&<small className="payment-help">Replacement work card is not currently available.</small>}
      </section>;
    }):<div className="empty"><ClipboardList size={24}/><strong>No archived or deleted work cards</strong><span>Archived, restored, deleted and replaced cards will appear here.</span></div>}
    {(page>0||more)&&<div className="modal-actions" style={{justifyContent:'space-between',alignItems:'center'}}><button type="button" className="secondary" disabled={loading||page===0} onClick={()=>setPage(p=>p-1)}>Previous</button><small>Page {page+1}</small><button type="button" className="secondary" disabled={loading||!more} onClick={()=>setPage(p=>p+1)}>Next</button></div>}
  </>;
}

function Empty() { return <div className="empty"><CalendarDays size={24}/><strong>No bookings here yet</strong><span>New appointments will show up here.</span></div>; }



function TipsPage({ tips, jobs, loading, onView }) {
  const now = new Date();
  const currentMonth = tips.filter(item => { const d = new Date(item.tip_date + 'T00:00:00'); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); }).reduce((sum,item) => sum + Number(item.amount || 0), 0);
  const currentYear = tips.filter(item => new Date(item.tip_date + 'T00:00:00').getFullYear() === now.getFullYear()).reduce((sum,item) => sum + Number(item.amount || 0), 0);
  const allTime = tips.reduce((sum,item) => sum + Number(item.amount || 0), 0);
  return <>
    <PageHeading eyebrow="BUSINESS INCOME · SEPARATE TRACKING" title="Tips" desc="Track additional tips and retained refunds separately from service income."/>
    <div className="payment-summary-grid">
      <div className="payment-summary-card"><span>This month</span><strong>${currentMonth.toFixed(2)}</strong><small>Tips recorded this month</small></div>
      <div className="payment-summary-card"><span>This year</span><strong>${currentYear.toFixed(2)}</strong><small>Tips recorded in {now.getFullYear()}</small></div>
      <div className="payment-summary-card"><span>All-time total</span><strong>${allTime.toFixed(2)}</strong><small>All recorded tips</small></div>
    </div>
    <div className="section-head"><div><h2>Tip history</h2><p>Tap an entry to open its job details.</p></div><span>{tips.length} {tips.length === 1 ? 'tip' : 'tips'}</span></div>
    {loading ? <div className="empty">Loading tips…</div> : tips.length ? <div className="payment-list">
      {tips.map(item => { const job = jobs.find(entry => entry.id === item.booking_id); return <button type="button" className="payment-row" key={item.id} onClick={() => job && onView(job.id)} disabled={!job}>
        <span className="payment-row-main"><strong>{job?.customer || 'Booking'}</strong><small>{job?.service || 'Job'} · {item.tip_date}</small></span>
        <span className="payment-row-balance"><strong>${Number(item.amount).toFixed(2)}</strong><small>{item.tip_type} · {item.tip_method}</small></span>
        <span className="calendar-open">Details ›</span>
      </button>; })}
    </div> : <div className="empty"><CircleDollarSign size={24}/><strong>No tips recorded yet</strong><span>Open a booking and add a tip to see it here.</span></div>}
  </>;
}

function MileagePage({ jobs, loading, onView }) {
  const entries = jobs.filter(job => Number(job.businessMiles || 0) > 0).sort((a, b) => String(b.rawDate || '').localeCompare(String(a.rawDate || '')));
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const yearMiles = entries.filter(job => job.rawDate && new Date(job.rawDate + 'T00:00:00').getFullYear() === year).reduce((sum, job) => sum + Number(job.businessMiles || 0), 0);
  const monthMiles = entries.filter(job => {
    if (!job.rawDate) return false;
    const date = new Date(job.rawDate + 'T00:00:00');
    return date.getFullYear() === year && date.getMonth() === month;
  }).reduce((sum, job) => sum + Number(job.businessMiles || 0), 0);
  const allMiles = entries.reduce((sum, job) => sum + Number(job.businessMiles || 0), 0);
  const formatMiles = value => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
  return <>
    <PageHeading eyebrow="BUSINESS TRAVEL" title="Mileage" desc="A quick look at the business miles recorded for your jobs."/>
    <div className="payment-summary-grid">
      <div className="payment-summary-card"><span>This month</span><strong>{formatMiles(monthMiles)} mi</strong><small>Business miles this month</small></div>
      <div className="payment-summary-card"><span>This year</span><strong>{formatMiles(yearMiles)} mi</strong><small>Business miles in {year}</small></div>
      <div className="payment-summary-card"><span>All-time total</span><strong>{formatMiles(allMiles)} mi</strong><small>Across all recorded jobs</small></div>
    </div>
    <div className="section-head"><div><h2>Mileage by job</h2><p>Tap a job to review or correct its mileage.</p></div><span>{entries.length} {entries.length === 1 ? 'job' : 'jobs'}</span></div>
    {loading ? <div className="empty">Loading mileage…</div> : entries.length ? <div className="payment-list">
      {entries.map(job => <button type="button" className="payment-row" key={job.id} onClick={() => onView(job.id)}>
        <span className="payment-row-main"><strong>{job.customer}</strong><small>{job.service} · {job.rawDate || job.date}{job.archivedAt?' · Archived':''}</small></span>
        <span className="payment-row-balance"><strong>{formatMiles(Number(job.businessMiles || 0))} mi</strong><small>{job.address || 'Job address not listed'}</small></span>
        <span className="calendar-open">Details ›</span>
      </button>)}
    </div> : <div className="empty"><Route size={24}/><strong>No mileage recorded yet</strong><span>Save a job’s one-way estimate and confirm the total miles when completing it.</span></div>}
  </>;
}

function Services({ items = [], loading, onSave, onToggle, onDelete }) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ category: 'General handyman', name: '', detail: '', typical: '' });
  const [saving, setSaving] = useState(false);
  const categories = ['General handyman', 'Plumbing', 'Lighting & electrical', 'Furniture & assembly', 'Home installation', 'TV mounting', 'Home Maintenance & Preventative Care', 'Other / Not Listed'];
  const beginAdd = (category = categories[0]) => { setEditing('new'); setForm({ category, name: '', detail: '', typical: '' }); };
  const beginEdit = item => { setEditing(item.id); setForm({ category: item.category, name: item.name, detail: item.detail || '', typical: item.typical || '' }); };
  const save = async event => {
    event.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const ok = await onSave({ ...form, id: editing === 'new' ? null : editing });
    setSaving(false);
    if (ok) setEditing(null);
  };
  return <>
    <PageHeading eyebrow="WHAT YOU OFFER" title="Your services" desc="Organize your work into customer-friendly categories. Add, edit, or temporarily deactivate individual services."/>
    <div className="service-manager-actions"><span>{items.filter(item => item.active).length} active services</span><button className="primary" onClick={() => beginAdd()}><Plus size={16}/> Add service</button></div>
    {editing && <form className="panel service-edit-form" onSubmit={save}>
      <div className="panel-title"><div><h3>{editing === 'new' ? 'Add a service' : 'Edit service'}</h3><p>Customers can choose this service when requesting a booking.</p></div></div>
      <label>Category<select value={form.category} onChange={e => setForm(old => ({ ...old, category: e.target.value }))}>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
      <label>Service name<input required maxLength="100" value={form.name} onChange={e => setForm(old => ({ ...old, name: e.target.value }))} placeholder="e.g. Faucet replacement"/></label>
      <label>Short description <span className="optional">(optional)</span><input maxLength="180" value={form.detail} onChange={e => setForm(old => ({ ...old, detail: e.target.value }))} placeholder="What does this service include?"/></label>
      <label>Typical time / notes <span className="optional">(optional)</span><input maxLength="180" value={form.typical} onChange={e => setForm(old => ({ ...old, typical: e.target.value }))} placeholder="e.g. Usually 1–2 hours; depends on the fixture."/></label>
      <div className="modal-actions"><button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save service'}</button></div>
    </form>}
    {loading ? <div className="empty">Loading services…</div> : categories.map(category => {
      const group = items.filter(item => item.category === category).sort((a,b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || a.name.localeCompare(b.name));
      return <section className="service-category panel" key={category}>
        <div className="service-category-heading"><div><h3>{category}</h3><small>{group.filter(item => item.active).length} active · {group.length} total</small></div><button className="secondary small" onClick={() => beginAdd(category)}><Plus size={15}/> Add here</button></div>
        {group.length ? group.map(item => <div className={item.active ? 'managed-service' : 'managed-service inactive'} key={item.id}>
          <div className="service-symbol"><Wrench size={18}/></div><div className="managed-service-info"><strong>{item.name}</strong>{item.detail && <p>{item.detail}</p>}{item.typical && <small>{item.typical}</small>}<span className={item.active ? 'service-mode' : 'service-mode inactive-mode'}>{item.active ? 'Visible to customers' : 'Inactive'}</span></div>
          <div className="managed-service-actions"><button className="secondary small" onClick={() => beginEdit(item)}>Edit</button><button className="secondary small" onClick={() => onToggle(item)}>{item.active ? 'Deactivate' : 'Activate'}</button><button className="text-button" onClick={() => onDelete(item)}>Delete</button></div>
        </div>) : <p className="service-empty">No services in this category yet.</p>}
      </section>;
    })}
    <div className="info-box"><strong>Simple, consistent pricing</strong><p>Most services start at $75 for the first hour, then $25 for each additional half-hour. You review every request and confirm the final scope, time, and price before approval. Materials are handled separately.</p></div>
  </>;
}
function SettingsPage() {
  return <><PageHeading eyebrow="BUSINESS PROFILE" title="Settings" desc="Your business details."/><div className="settings-card"><div className="settings-title"><div className="service-symbol"><Hammer/></div><div><h3>Dusty's Handy Services</h3><p>Business profile</p></div></div><div className="setting-line"><span><Mail size={16}/> Business email</span><b>DustysHandyServices@gmail.com</b></div><div className="setting-line"><span><MapPin size={16}/> Service area</span><b>Festus and surrounding areas, MO</b></div></div><div className="info-box"><strong>Calendar connection not active yet.</strong><p>We'll work on connecting your iPhone Calendar after the booking flow is in place. This preview does not read or change your personal calendar.</p></div></>;
}


function proposalLaborRate(duration) {
  const hours = Number(duration);
  return duration === 'quote' || !Number.isFinite(hours) || hours < 1 ? null : 75 + Math.round((hours - 1) * 2) * 25;
}

function revisedTotalForDuration(total, before, after, materialCharge) {
  const previousLabor = proposalLaborRate(before);
  const nextLabor = proposalLaborRate(after);
  if (nextLabor === null) return total;
  const enteredTotal = String(total).trim() === '' ? NaN : Number(total);
  // Existing job totals already include charged materials and any custom adjustment.
  // Apply only the labor-rate difference so neither is silently added twice.
  if (previousLabor !== null && Number.isFinite(enteredTotal)) {
    return String(Math.round(Math.max(0, materialCharge ?? 0, enteredTotal + nextLabor - previousLabor) * 100) / 100);
  }
  // A quote has no hourly baseline. Start with the standard labor plus known materials.
  if (materialCharge !== null) return String(Math.round((nextLabor + materialCharge) * 100) / 100);
  // Avoid guessing the amount of materials if their records could not be loaded.
  return total;
}

function ProposalModal({ job, materialCharge, onClose, onSend }) {
  const reschedule=job.status==='Approved';
  const [date, setDate] = useState(job.rawDate || '');
  const [time, setTime] = useState(job.rawTime || '09:00');
  const [duration, setDuration] = useState(job.duration ? String(job.duration) : 'quote');
  const [price, setPrice] = useState(String(job.price ?? proposalLaborRate(duration) ?? 0));
  const changeDuration = next => {
    setPrice(current => revisedTotalForDuration(current, duration, next, materialCharge));
    setDuration(next);
  };
  const [notes, setNotes] = useState(job.notes || '');
  const [proposalMessage, setProposalMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSend({ date, time, duration:reschedule?(job.duration?String(job.duration):'quote'):duration, price:reschedule?job.price:price, notes:reschedule?(job.notes||''):notes, proposalMessage });
    } finally { setSaving(false); }
  };
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <form className="modal" onSubmit={submit}>
      <div className="modal-head"><div><div className="eyebrow">BOOKING PROPOSAL</div><h2>{reschedule?'Reschedule appointment':'Adjust & send proposal'}</h2></div><button type="button" className="icon-button" onClick={onClose}><X/></button></div>
      <p>{reschedule?'Your original appointment remains confirmed until the customer accepts the new date and time.':'Update the details below. The customer will receive a text with a secure link to review the changes.'}</p>
      <label>Customer<input value={job.customer} readOnly/></label>
      <div className="form-grid"><label>New date<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label><label>New time<select required value={time} onChange={e=>setTime(e.target.value)}>{Array.from({length:96},(_,i)=>{const h=Math.floor(i/4),m=(i%4)*15,v=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;return <option key={v} value={v}>{new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</option>;})}</select></label></div>
      <div className="form-grid"><label>Duration<select disabled={reschedule} value={duration} onChange={e=>changeDuration(e.target.value)}>{Array.from({length:15},(_,i)=>(i+2)/2).map(hours=><option key={hours} value={hours}>{hours} {hours===1?'hour':'hours'}</option>)}<option value="quote">Quote required</option></select></label><label>Proposed total ($)<input type="number" min="0" step="0.01" required disabled={reschedule} value={price} onChange={e=>setPrice(e.target.value)}/></label></div>
      {!reschedule && <small className="payment-help">{materialCharge !== null ? `Existing material charges: ${materialCharge.toFixed(2)}. ` : 'Material charges could not be verified yet. '}{duration==='quote' ? 'Enter the total quote, including any charged materials.' : 'Time changes adjust labor by $25 per half-hour. You can still edit the total. Confirm the total includes all materials before sending.'}</small>}
      <label>Job details<textarea rows="3" disabled={reschedule} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Updated job details or notes"/></label>
      <label>Message to customer <span className="optional">(optional)</span><textarea rows="3" maxLength={1000} value={proposalMessage} onChange={e=>setProposalMessage(e.target.value)} placeholder="Explain a change, offer an alternative, or add a personal note."/></label>
      <small className="payment-help">Included in the text and the online proposal conversation, separate from the job details.</small>
      <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving?'Preparing text…':'Create proposal & text customer'}</button></div>
    </form>
  </div>;
}

function BookingModal({onClose, onSave, customerProfile, services = defaultServiceCatalog}) {
  const [form, setForm] = useState({customer:customerProfile?.name||'', service:customerProfile?.filterService?(services.find(s=>s.name==='Filter replacement')?.name||services[0]?.name||'Filter replacement'):'Furniture assembly', date:customerProfile?.filterServiceDate||'', time:'', address:customerProfile?.address||'', phone:customerProfile?.phone||'', email:customerProfile?.email||'', type:'Approval required', duration:'1', notes:''});
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (key,value) => setForm(old => ({...old,[key]:value}));
  const estimatedPrice = form.duration === 'quote' ? 0 : 75 + Math.round((Number(form.duration) - 1) * 2) * 25;
  const submit = async (e) => {
    e.preventDefault();if(saving)return;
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
    try { const ok=await onSave({...form, duration:form.duration==='quote'?'quote':Number(form.duration), price:estimatedPrice, photoPaths, date:form.date, businessCustomerId:customerProfile?.id||null, contactPreferences:customerProfile?.contact_preferences||[]}); if(ok===false)setError('Could not save booking. Please check the details and try again.'); } catch(e){setError(e.message||'Could not save booking.');}
    setSaving(false);
  };
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && !saving && onClose()}><form className="modal" onSubmit={submit}><div className="modal-head"><div><div className="eyebrow">NEW APPOINTMENT</div><h2>{customerProfile?.filterService?'Create filter work card':'Create a booking'}</h2></div><button type="button" className="icon-button" disabled={saving} onClick={onClose}><X/></button></div><label>Customer name<input required value={form.customer} readOnly={!!customerProfile} onChange={e=>update('customer',e.target.value)} placeholder="Customer name"/></label><div className="form-grid"><label>Service<select value={form.service} onChange={e=>update('service',e.target.value)}>{services.map(s=><option key={s.name}>{s.name}</option>)}</select></label><label>Booking type<input value="Approval required" readOnly /></label></div><div className="form-grid"><label>Date<input required type="date" value={form.date} onChange={e=>update('date',e.target.value)}/></label><label>Preferred time<select required value={form.time} onChange={e=>update('time',e.target.value)}><option value="">Choose a time</option>{Array.from({length:41},(_,i)=>{const h=9+Math.floor(i/4),m=(i%4)*15,v=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;return <option key={v} value={v}>{new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</option>;})}</select></label></div><label>Job address<input value={form.address} readOnly={!!customerProfile?.filterService} onChange={e=>update('address',e.target.value)} placeholder="Street, city"/></label><div className="form-grid"><label>Phone number<input value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="Optional"/></label><label>Requested time<select value={form.duration} onChange={e=>update('duration',e.target.value)}>{Array.from({length:15},(_,i)=>(i+2)/2).map(hours=><option key={hours} value={hours}>{hours} {hours === 1 ? 'hour' : 'hours'}</option>)}<option value="quote">More than 8 hours — Request a quote</option></select></label></div><label>Email<input type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="Optional"/></label><label>Describe the job <span className="optional">(optional, but helpful)</span><textarea rows="3" value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="Describe the work, furniture, parts, or anything I should know."/></label><label>Attach photos <span className="optional">(optional · up to 5 photos)</span><input type="file" accept="image/jpeg,image/png,image/heic,image/heif" multiple onChange={e=>setPhotos(Array.from(e.target.files || []).slice(0,5))}/><small className="customer-typical">JPG, PNG, or HEIC. Maximum 8 MB per photo. {photos.length} selected.</small></label>{error && <p className="form-error">{error}</p>}{customerProfile?.filterService&&<p className="payment-help">This creates a normal work card with the selected labor estimate. You will return to your filter service to record materials separately.</p>}<div className="price-preview"><span>{form.duration === 'quote' ? 'Pricing' : 'Estimated price'}</span><strong>{form.duration === 'quote' ? 'Quote required' : `${estimatedPrice}`}</strong><small>{form.duration === 'quote' ? 'Large jobs require owner review and a custom quote before approval.' : 'First hour $75, plus $25 for each additional half-hour.'}</small></div><div className="modal-actions"><button type="button" className="secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save booking'} <ChevronRight size={16}/></button></div></form></div>;
}



function CustomerAccountLogin(){
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const signIn=async e=>{
    e.preventDefault();if(busy)return;
    setBusy(true);setError('');
    try{
      const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
      if(error)throw error;
      setPassword('');
    }catch{setError('Could not sign in. Check your email and password, or contact Dusty for help.');}
    finally{setBusy(false);}
  };
  return <form className="customer-form" onSubmit={signIn}>
    <div className="customer-form-heading"><div><h2>Sign in to your account</h2><p>View your appointments and booking history.</p></div></div>
    <label>Email address<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
    <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password"/></label>
    {error&&<p role="alert" className="recovery-error">{error}</p>}
    <button className="primary customer-submit" type="submit" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
    <p className="customer-disclaimer">Need help signing in? Contact Dusty. You can always <a href="?book">request a service without an account</a>.</p>
  </form>;
}


function customerRequestLabel(type){
  return ({proposal:'Revised proposal request',reschedule:'Rescheduling request',cancellation:'Cancellation request',message:'Customer message'})[type]||'Appointment request';
}

function customerBookingStatus(booking){
  return String(booking.status||'pending').trim().toLowerCase();
}

function CustomerPortalBooking({booking,onOpen}){
  const status=customerBookingStatus(booking);
  const labels={pending:'Needs approval','needs approval':'Needs approval',approved:'Confirmed','awaiting customer':'Awaiting your response','awaiting customer approval':'Awaiting your response',completed:'Completed',declined:'Declined',canceled:'Canceled',cancelled:'Canceled'};
  const money=n=>Number(n||0).toLocaleString('en-US',{style:'currency',currency:'USD'});
  const billable=['approved','completed'].includes(status);
  const price=Math.max(0,Number(booking.price)||0),paid=Math.max(0,Number(booking.amount_paid)||0);
  const date=booking.date?new Date(String(booking.date)+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'}):'Date to be confirmed';
  const length=Number(booking.duration);
  const duration=Number.isFinite(length)&&length>0?length+' '+(length===1?'hour':'hours'):'To be confirmed';
  const line={display:'block',margin:'7px 0',fontSize:12,color:'#58675d',lineHeight:1.55,overflowWrap:'anywhere'};
  const content=<>
    <span style={{display:'flex',flexWrap:'wrap',justifyContent:'space-between',alignItems:'baseline',gap:8}}><strong style={{fontSize:15,overflowWrap:'anywhere'}}>{booking.service||'Service request'}</strong><span className="service-mode">{labels[status]||'In review'}</span></span>
    <span style={line}><strong>{date}</strong>{booking.time?' · '+formatBookingTime(String(booking.time)):''}</span>
    {booking.address&&<span style={line}>{booking.address}</span>}
    <span style={line}>Duration: {duration}</span>
    {billable?<span style={{display:'block',borderTop:'1px solid #dce5dc',paddingTop:5}}><span style={line}><strong>Job total:</strong> {money(price)}</span><span style={line}><strong>Payments recorded:</strong> {money(paid)}</span><span style={line}><strong>Remaining balance:</strong> {money(Math.max(0,price-paid))}</span></span>:!['declined','canceled','cancelled'].includes(status)&&<span style={line}><strong>Estimated price:</strong> {price>0?money(price):'Quote required'}</span>}
    {onOpen&&<span style={{display:'flex',alignItems:'center',justifyContent:'flex-end',fontSize:13,fontWeight:700,color:'#31513d',marginTop:10}}>View details <ChevronRight size={17}/></span>}
  </>;
  return onOpen
    ? <button type="button" className="proposal-review" onClick={onOpen} style={{display:'block',width:'100%',margin:'12px 0',font:'inherit',color:'#26372d',textAlign:'left',cursor:'pointer'}}>{content}</button>
    : <div className="proposal-review" style={{margin:'12px 0'}}>{content}</div>;
}

function CustomerPortalBookingDetails({booking,onBack,refreshKey}){
  const [activity,setActivity]=useState(null);
  const [loading,setLoading]=useState(true);
  const [activityError,setActivityError]=useState('');
  const [reload,setReload]=useState(0);
  const [mode,setMode]=useState('');
  const [message,setMessage]=useState('');
  const [date,setDate]=useState('');
  const [time,setTime]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const canChange=['pending','needs approval','approved','awaiting customer','awaiting customer approval'].includes(customerBookingStatus(booking));
  const titles={proposal:'Request a revised proposal',reschedule:'Request a different date or time',cancellation:'Request cancellation',message:'Message Dusty'};
  const stamp=value=>new Date(value).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Chicago'});
  const businessDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const datePart=part=>businessDate.find(p=>p.type===part)?.value;
  const minDate=[datePart('year'),datePart('month'),datePart('day')].join('-');
  useEffect(()=>{
    let active=true;
    setLoading(true);setActivityError('');setActivity(null);
    supabase.rpc('get_my_customer_booking_activity',{p_booking_id:booking.id}).then(({data,error})=>{
      if(!active)return;
      if(error||!Array.isArray(data?.requests)||!Array.isArray(data?.messages))setActivityError('Could not load this booking’s messages and requests. Refresh to try again.');
      else setActivity(data);
      setLoading(false);
    }).catch(()=>{if(active){setActivityError('Could not load this booking’s messages and requests. Refresh to try again.');setLoading(false);}});
    return()=>{active=false;};
  },[booking.id,refreshKey,reload]);
  useEffect(()=>{if(!canChange&&mode&&mode!=='message')setMode('');},[canChange,mode]);
  const choose=next=>{setMode(next);setMessage('');setDate('');setTime('');setError('');setNotice('');};
  const submit=async e=>{
    e.preventDefault();
    if(busy||!activity||!mode||!message.trim()||(!canChange&&mode!=='message'))return;
    setBusy(true);setError('');setNotice('');
    try {
      const result=await supabase.rpc('submit_my_customer_booking_request',{p_booking_id:booking.id,p_request_type:mode,p_message:message.trim(),p_requested_date:mode==='reschedule'?date:null,p_requested_time:mode==='reschedule'?time:null});
      if(result.error||result.data?.success!==true){
        const safe=['Please select a valid future appointment date and time.','Please enter a message of 1 to 3000 characters.','This booking cannot be changed. You can still send a message.','Booking access denied.'];
        const serverMessage=result.error?.message;
        throw new Error(safe.includes(serverMessage)?serverMessage:'Could not send your request. Please try again.');
      }
      setNotice(mode==='message'?'Your message has been sent to Dusty.':'Your request has been sent to Dusty. Your booking remains unchanged until Dusty confirms a change.');
      setMode('');setMessage('');setDate('');setTime('');setReload(v=>v+1);
    }catch(e){setError(e.message||'Could not send your request. Please try again.');}
    finally{setBusy(false);}
  };
  return <section>
    <div className="section-head"><button type="button" className="text-button" onClick={onBack} disabled={busy}>‹ Back to my bookings</button><button type="button" className="text-button" onClick={()=>setReload(v=>v+1)} disabled={busy||loading}>Refresh</button></div>
    <h2 style={{fontSize:19,marginTop:14}}>Booking details</h2>
    <CustomerPortalBooking booking={booking}/>
    {notice&&<div className="proposal-review" role="status">{notice}</div>}
    {loading?<p role="status">Loading messages and requests…</p>:activityError?<div role="alert" className="proposal-review"><p>{activityError}</p><button type="button" className="secondary" onClick={()=>setReload(v=>v+1)}>Try again</button></div>:activity&&<>
      {!mode?<><div className="section-head"><h2>Manage this booking</h2></div>
        <div style={{display:'grid',gap:9}}>
          <button type="button" className="primary" onClick={()=>choose('message')}><MessageSquare size={17}/> Message Dusty</button>
          {canChange&&<><button type="button" className="secondary" onClick={()=>choose('proposal')}><ClipboardList size={17}/> Request a revised proposal</button>
          <button type="button" className="secondary" onClick={()=>choose('reschedule')}><CalendarDays size={17}/> Request a different date or time</button>
          <button type="button" className="secondary" style={{color:'#974343'}} onClick={()=>choose('cancellation')}><X size={17}/> Request cancellation</button></>}
        </div>
        {canChange&&<p className="customer-disclaimer">Changes and cancellations require Dusty's approval.</p>}
      </>:<form onSubmit={submit} className="proposal-review">
        <h3 style={{marginTop:0}}>{titles[mode]}</h3>
        {mode==='reschedule'&&<><label>Preferred date<input required type="date" min={minDate} value={date} onChange={e=>setDate(e.target.value)}/></label><label>Preferred start time<select required value={time} onChange={e=>setTime(e.target.value)}><option value="">Choose a time</option>{Array.from({length:41},(_,i)=>{const minutes=540+i*15;const value=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');return <option key={value} value={value}>{formatBookingTime(value)}</option>;})}</select></label></>}
        <label>{mode==='cancellation'?'Reason for cancellation':mode==='proposal'?'What would you like to change?':'Your message'}<textarea required maxLength={3000} rows={4} value={message} onChange={e=>setMessage(e.target.value)} placeholder={mode==='proposal'?'Describe any changes to the work, time or materials…':mode==='cancellation'?'Tell us why you need to cancel…':'Write your message…'}/></label>
        {mode!=='message'&&<p>Your booking and balance remain unchanged until Dusty confirms a change.</p>}
        {error&&<p className="recovery-error" role="alert">{error}</p>}
        <div className="modal-actions" style={{flexWrap:'wrap'}}><button type="button" className="secondary" disabled={busy} onClick={()=>choose('')}>Back</button><button type="submit" className="primary" disabled={busy||!message.trim()}>{busy?'Sending…':mode==='message'?'Send message':'Send request'}</button></div>
      </form>}
      <div className="section-head"><h2>Requests</h2></div>
      {activity.requests.length?activity.requests.map(request=><div className="proposal-review" key={request.id}><div style={{display:'flex',justifyContent:'space-between',flexWrap:'wrap',gap:6}}><strong>{customerRequestLabel(request.type)}</strong><span className="service-mode">{({new:'Waiting for Dusty',reviewed:'Reviewed',resolved:'Resolved'})[request.status]||'In review'}</span></div><p>{stamp(request.created_at)}</p>{request.date&&<p>Preferred time: {formatBookingDate(request.date)} · {formatBookingTime(request.time)}</p>}<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{request.message}</p></div>):<p>No requests yet.</p>}
      <div className="section-head"><h2>Conversation</h2></div>
      {activity.messages.length?activity.messages.map(item=><div className="proposal-review" key={item.id} style={{background:item.sender==='owner'?'#eef4ed':'#f5f7f5'}}><strong>{item.sender==='owner'?'Dusty':'You'}</strong><p>{stamp(item.created_at)}</p>{item.reason&&<p><strong>Reason:</strong> {item.reason}</p>}<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{item.message}</p></div>):<p>No messages yet.</p>}
    </>}
  </section>;
}


function CustomerHeaderAccount({session:providedSession,onSignOut,signingOut=false,isOwner=false}){
  const external=providedSession!==undefined;
  const [internalSession,setInternalSession]=useState(null);
  const [internalOwner,setInternalOwner]=useState(null);
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const menuRef=useRef(null);
  const toggleRef=useRef(null);
  const session=external?providedSession:internalSession;
  const userId=session?.user?.id||null;
  const owner=external?isOwner:internalOwner?.userId===userId&&internalOwner?.allowed;
  useEffect(()=>{
    if(external)return;
    let active=true,seen=false;
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{
      if(active){seen=true;setInternalSession(next);}
    });
    supabase.auth.getSession().then(({data,error})=>{if(active&&!seen&&!error)setInternalSession(data.session);}).catch(()=>{});
    return()=>{active=false;subscription.unsubscribe();};
  },[external]);
  useEffect(()=>{
    if(external||!userId)return;
    let active=true;
    supabase.rpc('is_owner').then(({data,error})=>{if(active)setInternalOwner({userId,allowed:!error&&data===true});}).catch(()=>{});
    return()=>{active=false;};
  },[external,userId]);
  useEffect(()=>{setOpen(false);setError('');},[userId]);
  useEffect(()=>{
    if(!open)return;
    const outside=e=>{if(!menuRef.current?.contains(e.target))setOpen(false);};
    const escape=e=>{if(e.key==='Escape'){setOpen(false);toggleRef.current?.focus();}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[open]);
  const signOut=async()=>{
    if(busy||signingOut)return;
    if(onSignOut){setOpen(false);await onSignOut();return;}
    setBusy(true);setError('');
    try{
      const {error}=await supabase.auth.signOut();
      if(error)throw error;
      setOpen(false);
    }catch{setError('Could not sign out. Please try again.');}
    finally{setBusy(false);}
  };
  const buttonStyle={textDecoration:'none',minHeight:42,whiteSpace:'nowrap'};
  const itemStyle={display:'flex',alignItems:'center',gap:9,boxSizing:'border-box',padding:'12px 10px',minHeight:44,width:'100%',color:'#26372d',fontSize:13,fontWeight:700,textDecoration:'none',textAlign:'left',borderRadius:6,background:'transparent',border:0,cursor:'pointer',lineHeight:1.4};
  if(!userId)return <a className="secondary" href="?account" style={buttonStyle}>My account</a>;
  return <div ref={menuRef} style={{position:'relative'}}>
    <button ref={toggleRef} type="button" className="secondary" style={buttonStyle} aria-expanded={open} aria-controls="customer-account-menu" onClick={()=>setOpen(v=>!v)}>My account <ChevronDown size={16}/></button>
    {open&&<nav id="customer-account-menu" aria-label="Customer account" style={{position:'absolute',top:'calc(100% + 8px)',right:0,width:'min(260px, calc(100vw - 32px))',padding:6,zIndex:50,background:'#fff',border:'1px solid #dfe5df',borderRadius:10,boxShadow:'0 10px 30px #17251f26'}}>
      <a href="?account" style={itemStyle}><Users size={16}/> Account overview</a>
      {owner?<a href={window.location.pathname} style={itemStyle}><LayoutDashboard size={16}/> Owner dashboard</a>:<>
        <a href="?account&view=home" style={itemStyle}><Hammer size={16}/> My home</a>
        <a href="?account&view=maintenance" style={itemStyle}><CalendarCheck size={16}/> Recommended scheduled maintenance</a>
      </>}
      <div style={{borderTop:'1px solid #e5ebe5',margin:'4px 6px'}}/>
      <button type="button" style={itemStyle} disabled={busy||signingOut} onClick={signOut}>{busy||signingOut?'Signing out…':'Sign out'}</button>
      {error&&<p role="alert" style={{fontSize:12,color:'#974343',padding:8}}>{error}</p>}
    </nav>}
  </div>;
}

function CustomerHome({customers}){
  return <section>
    {customers.map((customer,index)=><div className="proposal-review" key={index}>
      <h3 style={{marginTop:0}}>Service address</h3>
      <p style={{overflowWrap:'anywhere',whiteSpace:'pre-wrap',fontSize:14}}>{customer.address||'No service address on file.'}</p>
      <div style={{borderTop:'1px solid #dce5dc',paddingTop:10,marginTop:12}}><strong>Contact information</strong>
      {customer.name&&<p>{customer.name}</p>}
      {customer.phone&&<p style={{overflowWrap:'anywhere'}}>{customer.phone}</p>}
      {customer.email&&<p style={{overflowWrap:'anywhere'}}>{customer.email}</p>}
      {!customer.phone&&!customer.email&&<p>No contact information on file.</p>}</div>
    </div>)}
    <p className="customer-disclaimer">Need to update your address or contact details? Contact Dusty.</p>
  </section>;
}

function CustomerMaintenance({bookings}){
  const [services,setServices]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    setLoading(true);setError('');
    supabase.from('business_services').select('category,name,detail,typical').eq('active',true).order('sort_order').then(({data,error})=>{
      if(!active)return;
      if(error){setServices([]);setError('Could not load maintenance services. Please try again.');}
      else setServices((data||[]).filter(service=>/maintenance|preventative|preventive/i.test(String(service.category||''))));
      setLoading(false);
    }).catch(()=>{if(active){setServices([]);setError('Could not load maintenance services. Please try again.');setLoading(false);}});
    return()=>{active=false;};
  },[attempt]);
  const lastCompleted=name=>bookings.filter(b=>String(b.status||'').trim().toLowerCase()==='completed'&&String(b.service||'').trim().toLowerCase()===String(name||'').trim().toLowerCase()&&b.date).map(b=>b.date).sort().pop();
  return <section>
    <p style={{fontSize:13,lineHeight:1.6}}>Suggested services to help care for your home. Request them when you need them — no automatic appointments or subscriptions.</p>
    {loading?<p role="status">Loading maintenance services…</p>:error?<div className="proposal-review" role="alert"><p>{error}</p><button type="button" className="secondary" onClick={()=>setAttempt(v=>v+1)}>Try again</button></div>:services.length?services.map((service,index)=>{
      const last=lastCompleted(service.name);
      return <div className="proposal-review" key={service.name+'-'+index}><h3 style={{marginTop:0,overflowWrap:'anywhere'}}>{service.name}</h3>
        {service.detail&&<p>{service.detail}</p>}
        {service.typical&&<p>{service.typical}</p>}
        {last&&<p><strong>Last completed:</strong> {new Date(String(last)+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}</p>}
        <a href={'?book&service='+encodeURIComponent(service.name)} className="secondary" style={{textDecoration:'none',minHeight:42,marginTop:6}}>Request this service <ChevronRight size={15}/></a>
      </div>;
    }):<div className="proposal-review"><p>No maintenance services are listed right now. You can still request a service to discuss your needs.</p></div>}
  </section>;
}

function CustomerAccount(){
  const [selectedBooking,setSelectedBooking]=useState(null);
  const [session,setSession]=useState(null);
  const [checking,setChecking]=useState(true);
  const [access,setAccess]=useState(null);
  const [refresh,setRefresh]=useState(0);
  const [signOutError,setSignOutError]=useState('');
  const [signingOut,setSigningOut]=useState(false);
  const userId=session?.user?.id||null;
  useEffect(()=>{setSelectedBooking(null);},[userId]);
  useEffect(()=>{
    let mounted=true,authEventSeen=false;
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{
      if(!mounted)return;
      authEventSeen=true;setSession(next);setChecking(false);
    });
    supabase.auth.getSession().then(({data,error})=>{
      if(!mounted||authEventSeen)return;
      if(!error)setSession(data.session);
      setChecking(false);
    }).catch(()=>{if(mounted&&!authEventSeen)setChecking(false);});
    return()=>{mounted=false;subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    let active=true;
    if(!userId){setAccess(null);return;}
    setAccess(previous=>previous?.userId===userId&&previous.status==='ready'?{...previous,refreshing:true}:{userId,status:'loading'});
    (async()=>{
      try{
        const owner=await supabase.rpc('is_owner');
        if(owner.error)throw owner.error;
        if(!active)return;
        if(owner.data===true){setAccess({userId,status:'owner'});return;}
        const result=await supabase.rpc('get_my_customer_portal');
        if(result.error)throw result.error;
        if(!Array.isArray(result.data?.customers)||!Array.isArray(result.data?.bookings))throw new Error('Invalid portal response');
        if(active)setAccess({userId,status:'ready',data:result.data});
      }catch{if(active)setAccess({userId,status:'error'});}
    })();
    return()=>{active=false;};
  },[userId,refresh]);
  useEffect(()=>{
    if(!userId)return;
    const reload=()=>{if(document.visibilityState==='visible')setRefresh(v=>v+1);};
    window.addEventListener('focus',reload);document.addEventListener('visibilitychange',reload);
    return()=>{window.removeEventListener('focus',reload);document.removeEventListener('visibilitychange',reload);};
  },[userId]);
  const signOut=async()=>{
    setSigningOut(true);setSignOutError('');
    try{const {error}=await supabase.auth.signOut();if(error)throw error;}
    catch{setSignOutError('Could not sign out. Please try again.');}
    finally{setSigningOut(false);}
  };
  const current=access?.userId===userId?access:null;
  const data=current?.status==='ready'?current.data:null;
  const historyStatuses=['completed','declined','cancelled','canceled'];
  const past=booking=>historyStatuses.includes(String(booking.status||'').trim().toLowerCase());
  const sorted=data?[...data.bookings].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.time||'').localeCompare(String(b.time||''))):[];
  const activeBookings=sorted.filter(b=>!past(b)),pastBookings=sorted.filter(past).reverse();
  const selected=selectedBooking?.userId===userId?sorted.find(b=>b.id===selectedBooking.id):null;
  const openBooking=b=>setSelectedBooking({userId,id:b.id});
  const requestedView=new URLSearchParams(window.location.search).get('view');
  const view=session&&current?.status!=='owner'&&['home','maintenance'].includes(requestedView)?requestedView:'overview';
  return <div className="customer-page">
    <header className="customer-header"><div className="brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div><CustomerHeaderAccount session={session} onSignOut={signOut} signingOut={signingOut} isOwner={current?.status==='owner'}/></header>
    <main className="customer-content">
      <div className="customer-hero"><h1>{view==='home'?'My home':view==='maintenance'?'Recommended scheduled maintenance':'My account'}</h1><p>{view==='home'?'Your service address and contact details.':view==='maintenance'?'Simple ways to keep your home maintained.':'Appointments and booking history in one place.'}</p></div>
      {checking||(userId&&(!current||current.status==='loading'))?<div className="customer-success" role="status">Loading your account…</div>:
      !session?<CustomerAccountLogin/>:
      <div className="customer-form">
        <div className="customer-form-heading"><div style={{minWidth:0}}><h2>{data?.customers?.[0]?.name?'Welcome, '+data.customers[0].name:'Your account'}</h2><p style={{overflowWrap:'anywhere'}}>{session.user.email}</p></div></div>
        {signOutError&&<p role="alert" className="recovery-error">{signOutError}</p>}
        {current?.status!=='owner'&&<a href="?book" className="primary customer-submit" style={{textDecoration:'none',marginTop:0,marginBottom:16}}>Request a service <ChevronRight size={17}/></a>}
        {current?.status==='owner'?<><p>You are signed in as the business owner. Use your dashboard to manage bookings, or sign out to switch accounts.</p><a className="primary" href={window.location.pathname} style={{textDecoration:'none'}}>Owner dashboard</a></>:
        current?.status==='error'?<><p role="alert">We couldn't load your account right now. Please try again.</p><button type="button" className="secondary" onClick={()=>setRefresh(v=>v+1)}>Try again</button></>:
        data&&!data.customers.length&&view!=='maintenance'?<div className="proposal-review"><strong>Your account is not linked yet</strong><p>Ask Dusty to connect your account to your customer record. You can still request a service without waiting.</p><button type="button" className="secondary" onClick={()=>setRefresh(v=>v+1)}>Check again</button></div>:
        data?<>{current.refreshing&&<p role="status">Refreshing your account…</p>}<div style={{display:current.refreshing?'none':'block'}}>{view==='home'?<CustomerHome customers={data.customers}/>:view==='maintenance'?<CustomerMaintenance bookings={data.bookings}/>:selected?
          <CustomerPortalBookingDetails key={selected.id} booking={selected} onBack={()=>setSelectedBooking(null)} refreshKey={refresh}/>:
          <><div className="section-head"><h2>Current bookings</h2><button type="button" className="text-button" onClick={()=>setRefresh(v=>v+1)}>Refresh</button></div>
          {activeBookings.length?activeBookings.map(b=><CustomerPortalBooking key={b.id} booking={b} onOpen={()=>openBooking(b)}/>):<p>No current bookings.</p>}
          <div className="section-head"><h2>Booking history</h2></div>
          {pastBookings.length?pastBookings.map(b=><CustomerPortalBooking key={b.id} booking={b} onOpen={()=>openBooking(b)}/>):<p>No past bookings yet.</p>}
          </>}</div></>:null}
      </div>}
      <footer className="customer-footer">Dusty's Handy Services · Festus, Missouri and surrounding areas</footer>
    </main>
  </div>;
}

function CustomerBooking() {
  const requestedService=new URLSearchParams(window.location.search).get('service')||'';
  const [services, setServices] = useState(defaultServiceCatalog);
  const [catalogReady,setCatalogReady]=useState(false);
  useEffect(() => { let active = true; supabase.from('business_services').select('category,name,detail,typical').eq('active', true).order('sort_order').then(({data}) => { if (active && data?.length) setServices(data); }).catch(()=>{}).finally(()=>{if(active)setCatalogReady(true);}); return () => { active = false; }; }, []);
  const [form, setForm] = useState({ customer: '', phone: '', email: '', contactPreferences: [], service: requestedService||'Grill assembly', date: '', time: '', street: '', city: '', state: '', zip: '', duration: '1', notes: '', filterSupply:'' });
  useEffect(() => {
    if (catalogReady&&services.length && !services.some(service => service.name === form.service)) {
      setForm(current => ({ ...current, service: services[0].name }));
    }
  }, [services, form.service,catalogReady]);
  const selectedService = services.find(service => service.name === form.service);
  const isFilterService=/filter/i.test(String(selectedService?.name||''));
  const filterSupplyOptions={customer:'I will provide my own compatible filters',quote:'Please quote the filters I need',discuss:'Not sure yet — let’s discuss'};
  const [photos, setPhotos] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [validationAttempted, setValidationAttempted] = useState(false);
  const update = (key, value) => setForm(old => ({ ...old, [key]: value }));
  const instant = false;
  const price = form.duration === 'quote' ? null : 75 + Math.round((Number(form.duration) - 1) * 2) * 25;
  const submit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const bookingForm = e.currentTarget;
    if(!selectedService){setSubmitError('Please choose an available service.');return;}
    if (!bookingForm.checkValidity()) {
      setValidationAttempted(true);
      const firstInvalid = bookingForm.querySelector(':invalid');
      if (firstInvalid) {
        firstInvalid.focus();
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setSubmitError('Please check the fields highlighted in red and complete or correct them.');
      return;
    }
    setSubmitting(true);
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
      contact_preferences: form.contactPreferences,
      service: form.service,
      booking_date: form.date,
      booking_time: form.time,
      address: [form.street.trim(), [form.city.trim(), form.state.trim(), form.zip.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', '),
      duration: String(form.duration),
      booking_type: 'approval',
      estimated_price: price === null ? 0 : price,
      notes: [isFilterService&&form.filterSupply&&filterSupplyOptions[form.filterSupply]?'Filter preference: '+filterSupplyOptions[form.filterSupply]:null,form.notes.trim()].filter(Boolean).join('\n\n')||null,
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
    <header className="customer-header"><div className="brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div><CustomerHeaderAccount/></header>
    <main className="customer-content">
      <div className="customer-hero"><div className="eyebrow">LOCAL HELP YOU CAN COUNT ON</div><h1>Let's get that project done.</h1><p>Tell us what you need, and we'll help get it on the schedule.</p></div>
      {submitted ? <div className="customer-success"><div className="success-icon"><Check size={25}/></div><h2>Thanks, {form.customer}!</h2><p>Your request has been sent to Dusty's Handy Services. It is not confirmed yet; Dusty will review it and contact you to confirm availability and details.</p><button className="primary" onClick={() => setSubmitted(false)}>Back to booking form</button></div> :
      <form className={`customer-form${validationAttempted ? ' validation-attempted' : ''}`} onSubmit={submit} noValidate>
        <div className="customer-form-heading"><div><h2>Request an appointment</h2><p>Fill in the details below to get started.</p></div><span className="service-mode">Owner approval required</span></div>
        <label>What service do you need?<select value={form.service} onChange={e=>update('service',e.target.value)}>{Array.from(new Set(services.map(s => s.category))).map(category => <optgroup key={category} label={category}>{services.filter(s => s.category === category).map(service => <option key={service.name} value={service.name}>{service.name}{service.detail ? ' — ' + service.detail : ''}</option>)}</optgroup>)}</select>{selectedService && <div className="customer-service-details"><strong>{selectedService.name}</strong>{selectedService.detail && <p>{selectedService.detail}</p>}{selectedService.typical && <small>{selectedService.typical}</small>}</div>}</label>
        {isFilterService&&<label>How would you like to get your filters? <span className="optional">(optional)</span><select value={form.filterSupply} onChange={e=>update('filterSupply',e.target.value)}><option value="">Choose an option</option>{Object.entries(filterSupplyOptions).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select><small className="customer-typical">You can supply compatible filters or request a quote from Dusty. Any product price will be confirmed before purchase.</small></label>}
        <div className="customer-grid"><label>Your name<input required value={form.customer} onChange={e=>update('customer',e.target.value)} placeholder="Full name"/></label><label>Phone number<input required type="tel" value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="Best number to reach you"/></label></div>
        <label>Email address <span className="optional">{form.contactPreferences.includes('Email')?'(required)':'(optional)'}</span><input required={form.contactPreferences.includes('Email')} type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@example.com"/></label>
        <fieldset style={{border:'1px solid #d1d5db',borderRadius:8,padding:'6px 8px 8px',margin:'0 0 15px',minWidth:0}}>
          <legend style={{fontSize:12,fontWeight:700,color:'#66746a'}}>Preferred method of communication <span className="optional">(optional)</span></legend>
          <small style={{display:'block',fontSize:11,color:'#66746a'}}>Select all that apply.</small>
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:4,marginTop:4}}>
            {['Text message','Phone call','Email'].map(method=><label key={method} style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:5,margin:0,padding:'4px 2px',minHeight:44,textAlign:'center',fontSize:12,cursor:'pointer'}}>
              <input style={{width:20,height:20,flex:'0 0 20px',margin:0,padding:0,accentColor:'#476b50',outline:'revert'}} type="checkbox" checked={form.contactPreferences.includes(method)} onChange={e=>update('contactPreferences',e.target.checked?[...form.contactPreferences,method]:form.contactPreferences.filter(m=>m!==method))}/>
              <span>{method}</span>
            </label>)}
          </div>
        </fieldset>
        <label>Street address<input required autoComplete="street-address" value={form.street} onChange={e=>update('street',e.target.value)} placeholder="House number and street name"/></label>
        <div className="customer-grid"><label>City <span className="optional">(optional)</span><input autoComplete="address-level2" value={form.city} onChange={e=>update('city',e.target.value)} placeholder="City"/></label><label>State <span className="optional">(optional)</span><input autoComplete="address-level1" value={form.state} onChange={e=>update('state',e.target.value)} placeholder="State"/></label></div>
        <label>ZIP code<input required inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{5}(-[0-9]{4})?" title="Enter a 5-digit ZIP code, or ZIP+4." value={form.zip} onChange={e=>update('zip',e.target.value)} placeholder="5-digit ZIP code"/></label>
        <div className="customer-grid"><label>Preferred date<input required type="date" min={new Date().toISOString().slice(0,10)} value={form.date} onChange={e=>update('date',e.target.value)}/></label><label>Preferred start time<select required value={form.time} onChange={e=>update('time',e.target.value)}><option value="">Choose a time</option>{Array.from({length:41},(_,i)=>{const minutes=9*60+i*15,h=Math.floor(minutes/60),m=minutes%60,v=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;return <option key={v} value={v}>{new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</option>;})}</select><small className="customer-typical">Need a different time? If these times don't work for your schedule, let us know in the job notes. We'll do our best to accommodate special scheduling requests.</small></label></div>
        <label>Describe the job <span className="optional">(optional, but helpful)</span><textarea rows="4" value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="For example: assemble a king-size bed and two nightstands. If you have a link for something that needs assembly or installation, you can paste it here." /></label>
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


function CustomerProposal() {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [proposal, setProposal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [responded, setResponded] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [mode, setMode] = useState('');
  const [reason, setReason] = useState('');
  const [comments, setComments] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const endpoint = 'https://grxrmhfrlurrimhfaxwu.supabase.co/functions/v1/Booking-response';
  const [confirmingDetails, setConfirmingDetails] = useState(false);
  const [confirmationIssue, setConfirmationIssue] = useState('');
  const confirmedBooking = proposal?.status === 'accepted' ? proposal.confirmed_booking : null;
  const confirmedStatus = String(confirmedBooking?.status || '').trim().toLowerCase();
  const calendarData = confirmedStatus === 'approved' && confirmedBooking.duration !== 'quote' && Number(confirmedBooking.duration) > 0 ? (() => {
    const start = new Date(confirmedBooking.date + 'T' + String(confirmedBooking.time || '').slice(0, 5) + ':00');
    if (Number.isNaN(start.getTime())) return null;
    const end = new Date(start.getTime() + Number(confirmedBooking.duration) * 60 * 60 * 1000);
    const calendarDate = value => value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const details = [confirmedBooking.notes].filter(Boolean).join('\n\n');
    const title = confirmedBooking.service + " - Dusty's Handy Services";
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: title,
      dates: calendarDate(start) + '/' + calendarDate(end),
      details
    });
    const escapeIcs = value => String(value || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Dustys Handy Services//Booking//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + start.getTime() + '-' + encodeURIComponent(confirmedBooking.service || 'booking') + '@dustyshandyservices',
      'DTSTAMP:' + calendarDate(new Date()),
      'DTSTART:' + calendarDate(start),
      'DTEND:' + calendarDate(end),
      'SUMMARY:' + escapeIcs(title),
      'DESCRIPTION:' + escapeIcs(details),
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
    return {
      google: 'https://calendar.google.com/calendar/render?' + params.toString(),
      apple: ics
    };
  })() : null;

  const downloadAppleCalendar = () => {
    if (!calendarData?.apple) return;
    const file = new Blob([calendarData.apple], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dustys-handy-services-booking.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const fetchProposal = async () => {
    const response = await fetch(`${endpoint}?token=${encodeURIComponent(token)}`, {
      cache: 'no-store',
      headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` }
    });
    const result = await response.json();
    if (!response.ok || !result.proposal) throw new Error(result.error || 'This approval link is no longer available.');
    return result.proposal;
  };
  const refreshConfirmation = async () => {
    setConfirmingDetails(true);
    setConfirmationIssue('');
    try {
      const updated = await fetchProposal();
      setProposal(updated);
      if (updated.status !== 'accepted' || !updated.confirmed_booking) throw new Error('Current appointment details could not be verified. Please refresh or contact Dusty before adding this appointment to your calendar.');
    } catch (error) {
      setConfirmationIssue(error.message || 'Current appointment details could not be verified.');
    } finally { setConfirmingDetails(false); }
  };
  useEffect(() => {
    let active = true;
    fetchProposal()
      .then(updated => {
        if (!active) return;
        setProposal(updated);
        if (updated.status === 'accepted') {
          setAccepted(true);
          setResponded(true);
          setMessage('Your proposal was accepted.');
          if (!updated.confirmed_booking) setConfirmationIssue('Current appointment details could not be verified. Please refresh or contact Dusty before adding this appointment to your calendar.');
        }
      })
      .catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const respond = async (answer) => {
    if (answer === 'declined' && !reason) {
      setMessage('Please choose a reason so Dusty knows why the revised booking does not work.');
      return;
    }
    if (answer === 'request_changes' && !requestMessage.trim()) {
      setMessage('Please enter a message or describe the change you would like.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const body = { token, response: answer };
      if (answer === 'declined') {
        body.reason = reason;
        body.message = comments.trim();
      }
      if (answer === 'request_changes') body.message = requestMessage.trim();
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` },
        body: JSON.stringify(body)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'We could not record your response.');
      setMessage(result.message || (answer === 'accepted'
        ? 'Your revised booking has been accepted! Your appointment is confirmed.'
        : answer === 'declined'
          ? 'Your feedback has been sent to Dusty.'
          : 'Your message has been sent to Dusty. Your proposal is still open.'));
      if (answer === 'request_changes') {
        setRequestMessage('');
        setMode('');
      } else {
        setAccepted(answer === 'accepted');
        setResponded(true);
        if (answer === 'accepted') await refreshConfirmation();
        else setProposal(null);
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  return <div className="customer-page">
    <header className="customer-header"><div className="brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div><span>BOOKING UPDATE</span></header>
    <main className="customer-content">
      <div className="customer-hero"><div className="eyebrow">DUSTY'S HANDY SERVICES</div><h1>{accepted?'Review your current appointment.':proposal?.proposal_type==='reschedule'?'Review your appointment change.':'Review your updated booking.'}</h1><p>{accepted?'Your latest booking details are shown below.':'Please check the proposed details below and let us know if they work for you.'}</p></div>
      {loading ? <div className="customer-success">Loading your booking update…</div> : responded ? <div className="customer-success"><div className="success-icon"><Check size={25}/></div><h2>{message}</h2><p>{accepted ? 'Thank you for choosing Dusty\'s Handy Services. Please refer to the current booking details below.' : 'Dusty has been notified of your response. Thank you for getting back to us.'}</p>
        {accepted && confirmingDetails && <p role="status">Checking your current confirmed appointment…</p>}
        {accepted && !confirmingDetails && confirmationIssue && <div className="proposal-review"><p role="alert">{confirmationIssue}</p><button className="secondary" onClick={refreshConfirmation}>Refresh appointment details</button></div>}
        {accepted && !confirmingDetails && !confirmationIssue && confirmedBooking && <div className="proposal-review">
          <h3>{confirmedStatus === 'approved'?'Current confirmed job details':'Current booking details'}</h3>
          <p><strong>Service:</strong> {confirmedBooking.service}</p>
          <p><strong>Status:</strong> {confirmedStatus === 'approved'?'Confirmed':confirmedBooking.status}</p>
          <p><strong>Date:</strong> {confirmedBooking.date ? new Date(`${confirmedBooking.date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'Date TBD'}</p>
          <p><strong>Time:</strong> {formatBookingTime(confirmedBooking.time)}</p>
          <p><strong>Estimated duration:</strong> {confirmedBooking.duration === 'quote' ? 'Quote required' : `${confirmedBooking.duration} hours`}</p>
          <p><strong>Agreed price:</strong> ${Number(confirmedBooking.price).toFixed(2)}</p>
          {confirmedBooking.notes && <p><strong>Job details:</strong> {confirmedBooking.notes}</p>}
          {calendarData ? <div className="modal-actions calendar-actions"><a className="primary" href={calendarData.google} target="_blank" rel="noreferrer">Add to Google Calendar</a><button className="primary" type="button" onClick={downloadAppleCalendar}>Add to Apple Calendar</button></div> : confirmedStatus === 'approved' && <p className="customer-disclaimer">Dusty will confirm any remaining scheduling details.</p>}
          {calendarData && <p className="customer-disclaimer">If you previously saved this appointment at a different time, remove the old calendar event before adding your current appointment.</p>}
          <p className="customer-disclaimer">You can take a screenshot of these details for your records.</p>
        </div>}
      </div> : proposal ? <div className="customer-success">
        <h2>{proposal.service}</h2>
        {proposal.proposal_type==='reschedule'?<><section className="proposal-review"><h3>Original confirmed appointment</h3><p><strong>Service:</strong> {proposal.service}</p><p><strong>Date:</strong> {formatBookingDate(proposal.original_date)}</p><p><strong>Time:</strong> {formatBookingTime(proposal.original_time)}</p><p><strong>Estimated duration:</strong> {proposal.duration==='quote'?'Quote required':`${proposal.duration} hours`}</p><p><strong>Agreed price:</strong> ${Number(proposal.price).toFixed(2)}</p>{proposal.notes&&<p><strong>Job details:</strong> {proposal.notes}</p>}</section><section className="proposal-review" style={{marginTop:16}}><h3>Proposed schedule change</h3><p><strong>New date:</strong> {formatBookingDate(proposal.date)}</p><p><strong>New time:</strong> {formatBookingTime(proposal.time)}</p><p>All other job details remain unchanged.</p></section></>:<div className="proposal-review"><p><strong>Date:</strong> {new Date(`${proposal.date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p><p><strong>Time:</strong> {formatBookingTime(proposal.time)}</p><p><strong>Estimated duration:</strong> {proposal.duration === 'quote' ? 'Quote required' : `${proposal.duration} hours`}</p><p><strong>Proposed price:</strong> ${Number(proposal.price).toFixed(2)}</p>{proposal.notes && <p><strong>Job details:</strong> {proposal.notes}</p>}</div>}
        <p>{proposal.proposal_type==='reschedule'?'Accepting confirms the new appointment time. Declining keeps your original appointment.':'Accepting confirms these revised booking details. If something does not work, you can decline with a reason or ask Dusty a question without declining.'}</p>
        {proposal.conversation?.length > 0 && <section className="proposal-review"><h3>{proposal.conversation.length===1&&proposal.conversation[0].sender==='owner'?'Message from Dusty':'Conversation'}</h3>{proposal.conversation.map((entry,index)=><p key={entry.id || index} style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}><strong>{entry.sender === 'owner' ? 'Dusty' : 'You'} · {new Date(entry.created_at).toLocaleString()}</strong>{entry.reason && <><br/><strong>Reason:</strong> {entry.reason}</>}<br/>{entry.message}</p>)}</section>}
        {proposal.canRespond === false && <p className="customer-disclaimer">This proposal has already been answered. You can still review the conversation above.</p>}
        {message && <p className="customer-disclaimer" role="status">{message}</p>}
        {proposal.canRespond !== false && (!mode ? <div className="modal-actions">
          <button className="secondary" disabled={busy} onClick={()=>setMode('decline')}>{proposal.proposal_type==='reschedule'?'Keep original appointment':'Decline changes'}</button>
          <button className="secondary" disabled={busy} onClick={()=>setMode('contact')}>Request changes / Contact Dusty</button>
          <button className="primary" disabled={busy} onClick={()=>respond('accepted')}>{busy?'Sending…':proposal.proposal_type==='reschedule'?'Accept new appointment':'Accept changes'}</button>
        </div> : mode === 'decline' ? <form className="customer-form" onSubmit={event=>{event.preventDefault();respond('declined');}}>
          <h3>Why does this proposal not work?</h3>
          <label>Reason<select required value={reason} onChange={event=>setReason(event.target.value)}><option value="">Choose a reason</option><option value="Different price">The price is different than expected</option><option value="Change date or time">I need a different date or time</option><option value="Question about service">I have a question about the service</option><option value="Decided not to proceed">I decided not to move forward</option><option value="Other">Other</option></select></label>
          <label>Additional comments <span className="optional">(optional)</span><textarea rows="4" maxLength="3000" value={comments} onChange={event=>setComments(event.target.value)} placeholder="Tell Dusty a little more, if you'd like."/></label>
          <div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setMode('')}>Back</button><button className="primary" type="submit" disabled={busy}>{busy?'Sending…':'Send decline & feedback'}</button></div>
        </form> : <form className="customer-form" onSubmit={event=>{event.preventDefault();respond('request_changes');}}>
          <h3>How can Dusty help?</h3>
          <p>Ask a question or describe the change you need. This will not decline your proposal.</p>
          <label>Your message<textarea rows="5" required maxLength="3000" value={requestMessage} onChange={event=>setRequestMessage(event.target.value)} placeholder="For example, could we look at a different date or talk about the price?"/></label>
          <div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setMode('')}>Back</button><button className="primary" type="submit" disabled={busy}>{busy?'Sending…':'Send message'}</button></div>
        </form>)}
      </div> : <div className="customer-success"><h2>{message || 'This link is unavailable.'}</h2><p>If you need help, please contact Dusty's Handy Services directly.</p></div>}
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



function catalogSafeUrl(value){
  const raw=String(value||'').trim();
  if(!raw)return '';
  try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}
}

function EquipmentBarcodeScanner({onResult,onClose}){
  const videoRef=useRef(null),callbackRef=useRef(onResult);
  const [error,setError]=useState('');
  useEffect(()=>{callbackRef.current=onResult;},[onResult]);
  useEffect(()=>{
    let cancelled=false,controls=null;
    (async()=>{
      try{
        if(!window.ZXingBrowser?.BrowserMultiFormatReader)throw new Error('Scanner unavailable');
        const reader=new window.ZXingBrowser.BrowserMultiFormatReader();
        const resultControls=await reader.decodeFromVideoDevice(undefined,videoRef.current,(result,_error,activeControls)=>{
          if(result&&!cancelled){cancelled=true;activeControls?.stop();callbackRef.current(String(result.getText()||'').trim());}
        });
        if(cancelled)resultControls?.stop();else controls=resultControls;
      }catch{if(!cancelled)setError('Camera could not start. Allow Safari camera access or enter the barcode manually.');}
    })();
    return()=>{cancelled=true;controls?.stop();const stream=videoRef.current?.srcObject;if(stream?.getTracks)stream.getTracks().forEach(track=>track.stop());};
  },[]);
  return <div className="inventory-scanner" style={{margin:'12px 0'}}>
    <p>Point your camera at the product barcode.</p>
    <video ref={videoRef} autoPlay muted playsInline/>
    {error&&<p role="alert">{error}</p>}
    <button type="button" className="secondary" onClick={onClose}>Close scanner</button>
  </div>;
}

async function lookupEquipmentUPC(code){
  // Only query ordinary UPC/EAN/GTIN product numbers, not serial numbers or arbitrary labels.
  if(!/^(?:\d{8}|\d{12,14})$/.test(code))return null;
  try{
    const response=await fetch('https://api.upcitemdb.com/prod/trial/lookup?upc='+encodeURIComponent(code),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(6500)});
    if(response.ok){const result=await response.json();const match=result?.items?.[0];if(match?.title)return {name:String(match.title),brand:String(match.brand||'')};}
  }catch{}
  return null;
}

const blankSupplierPricing={supplier_unit_cost:'',supplier_shipping_per_unit:'',selling_price:'',markup:'20',auto_price:true,dirty:false};
const supplierPricingFrom=item=>item?{supplier_unit_cost:item.supplier_unit_cost==null?'':String(item.supplier_unit_cost),supplier_shipping_per_unit:item.supplier_shipping_per_unit==null?'':String(item.supplier_shipping_per_unit),selling_price:String(item.selling_price??0),markup:String(item.supplier_markup_percent??20),auto_price:item.supplier_auto_price!==false,dirty:false}:({...blankSupplierPricing});
const roundSupplierMoney=value=>Math.round((value+Number.EPSILON)*100)/100;
function supplierPricingInfo(pricing){
  const valid=pricing.markup!==''&&(pricing.auto_price||pricing.selling_price!=='')&&[pricing.supplier_unit_cost,pricing.supplier_shipping_per_unit,pricing.selling_price,pricing.markup].every(v=>v===''||(Number.isFinite(Number(v))&&Number(v)>=0));
  const hasCost=pricing.supplier_unit_cost!==''||pricing.supplier_shipping_per_unit!=='';
  const landed=roundSupplierMoney(Number(pricing.supplier_unit_cost||0)+Number(pricing.supplier_shipping_per_unit||0));
  const suggested=Math.ceil(roundSupplierMoney(landed*(1+Number(pricing.markup||0)/100)));
  const price=pricing.selling_price===''?(hasCost&&pricing.auto_price?suggested:0):Number(pricing.selling_price);
  return {valid,hasCost,landed,suggested,price};
}
function changeSupplierPricing(current,key,value){
  const next={...current,[key]:value,dirty:true};
  if(key==='selling_price')next.auto_price=false;
  if(next.auto_price&&['supplier_unit_cost','supplier_shipping_per_unit','markup','auto_price'].includes(key)){
    const info=supplierPricingInfo(next);
    if(info.valid&&info.hasCost)next.selling_price=String(info.suggested);
  }
  return next;
}
function supplierPricingPayload(pricing){
  const amount=value=>value===''?null:Number(value);
  return {supplier_unit_cost:amount(pricing.supplier_unit_cost),supplier_shipping_per_unit:amount(pricing.supplier_shipping_per_unit),selling_price:roundSupplierMoney(supplierPricingInfo(pricing).price),supplier_markup_percent:Number(pricing.markup),supplier_auto_price:pricing.auto_price};
}
function SupplierPricingFields({item,pricing,onChange,disabled=false}){
  const {valid,hasCost,landed,suggested,price}=supplierPricingInfo(pricing);
  return <div style={{marginTop:12}}>
    <strong>Product pricing (per unit)</strong>
    {item&&<p className="payment-help">Current inventory cost: ${Number(item.purchase_cost||0).toFixed(2)} · Current customer price: ${Number(item.selling_price||0).toFixed(2)}. Supplier estimates do not change actual inventory cost or stock.</p>}
    <div className="form-grid">
      <label className="payment-input-label">Supplier price ($)<input type="number" min="0" step="0.01" inputMode="decimal" value={pricing.supplier_unit_cost} onChange={e=>onChange('supplier_unit_cost',e.target.value)} placeholder="12.95" disabled={disabled}/></label>
      <label className="payment-input-label">Shipping, tax & fees per unit ($)<input type="number" min="0" step="0.01" inputMode="decimal" value={pricing.supplier_shipping_per_unit} onChange={e=>onChange('supplier_shipping_per_unit',e.target.value)} placeholder="5.95" disabled={disabled}/></label>
    </div>
    {hasCost&&valid&&<p><strong>Estimated landed cost: ${landed.toFixed(2)}</strong></p>}
    <label className="payment-input-label">Markup (%)<input type="number" inputMode="decimal" min="0" step="0.01" value={pricing.markup} onChange={e=>onChange('markup',e.target.value)} disabled={disabled}/></label>
    <label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" style={{width:'auto'}} checked={pricing.auto_price} onChange={e=>onChange('auto_price',e.target.checked)} disabled={disabled}/> Automatically recalculate customer price</label>
    {hasCost&&valid&&<p className="payment-help">Suggested price: ${suggested.toFixed(2)} (landed cost plus markup, rounded up to the next whole dollar).</p>}
    {hasCost&&valid&&!pricing.auto_price&&<button type="button" className="secondary" disabled={disabled} onClick={()=>onChange('auto_price',true)}>Use suggested price: ${suggested.toFixed(2)}</button>}
    <label className="payment-input-label">Customer price ($)<input type="number" inputMode="decimal" min="0" step="0.01" value={pricing.selling_price} onChange={e=>onChange('selling_price',e.target.value)} placeholder={hasCost&&valid?suggested.toFixed(2):'0.00'} disabled={disabled}/></label>
    <p className="payment-help">{pricing.auto_price?'Changing cost or markup recalculates this price. Enter a custom price to switch to manual pricing.':'Manual pricing: supplier cost changes will not change your customer price until you turn automatic pricing back on.'}</p>
    {hasCost&&valid&&<p className="payment-help">Estimated gross profit per unit: ${(price-landed).toFixed(2)}. Actual cost is recorded when stock is purchased.</p>}
    <p className="payment-help">Changes apply to future quotes and material additions only. No stock, purchase, payment or existing customer charge is changed.</p>
  </div>;
}

function EquipmentCatalogPage({inventoryItems=[],loadingInventory,onSaveInventory,onUpdateInventoryPricing}){
  const blankEquipment={name:'',equipment_type:'',manufacturer:'',model_number:'',serial_number:'',manufacturer_part_number:'',barcode:'',manufacturer_url:'',notes:''};
  const blankFilter={name:'',filter_manufacturer:'',filter_part_number:'',filter_size:'',filter_rating:'',barcode:'',maintenance_action:'inspect',recommended_interval:'',recommended_interval_days:'',default_quantity:'1',instructions_url:'',product_url:'',inventory_item_id:'',notes:''};
  const actionLabels={inspect:'Inspect',clean:'Clean',replace:'Replace',clean_or_replace:'Clean or replace'};
  const [equipment,setEquipment]=useState([]);
  const [specs,setSpecs]=useState([]);
  const [search,setSearch]=useState('');
  const [archived,setArchived]=useState(false);
  const [selectedId,setSelectedId]=useState(null);
  const [draft,setDraft]=useState(null);
  const [filterDraft,setFilterDraft]=useState(null);
  const [recommended,setRecommended]=useState({...blankFilter,maintenance_action:'replace',create_inventory:true});
  const blankPricing=blankSupplierPricing;
  const [pricing,setPricing]=useState(blankPricing);
  const [createFilterInventory,setCreateFilterInventory]=useState(false);
  const [inventorySearch,setInventorySearch]=useState('');
  const [activeSuggestion,setActiveSuggestion]=useState('');
  const [selectedFilterHint,setSelectedFilterHint]=useState('');
  const [scanMode,setScanMode]=useState('');
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false);
  const [lookup,setLookup]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const lookupVersion=useRef(0);
  useEffect(()=>{
    let active=true;
    setLoading(true);setLoadError('');
    Promise.all([
      supabase.from('equipment_catalog').select('*').order('name'),
      supabase.from('equipment_filter_specs').select('*').order('name')
    ]).then(([models,filters])=>{
      if(!active)return;
      if(models.error||filters.error){setLoadError('Could not load the equipment catalog. Please try again.');}
      else{setEquipment(models.data||[]);setSpecs(filters.data||[]);}
      setLoading(false);
    }).catch(()=>{if(active){setLoadError('Could not load the equipment catalog. Please try again.');setLoading(false);}});
    return()=>{active=false;lookupVersion.current++;};
  },[refresh]);
  // On mobile Safari, tapping a suggestion can blur the input without focusing the button.
  // Do not dismiss on blur: a click must be able to reach the mounted suggestion.
  useEffect(()=>{
    if(!activeSuggestion)return;
    const outside=event=>{
      if(!event.target?.closest?.('[data-catalog-search]'))setActiveSuggestion('');
    };
    document.addEventListener('pointerdown',outside,true);
    return()=>document.removeEventListener('pointerdown',outside,true);
  },[activeSuggestion]);
  const selected=equipment.find(item=>item.id===selectedId);
  const sorted=items=>[...items].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
  const resetMessages=()=>{setError('');setNotice('');};
  const beginEquipment=(item=null,barcode='')=>{
    lookupVersion.current++;setLookup(false);setScanMode('');setFilterDraft(null);resetMessages();
    setRecommended({...blankFilter,maintenance_action:'replace',create_inventory:true});setInventorySearch('');setPricing(blankPricing);setActiveSuggestion('');setSelectedFilterHint('');
    setDraft(item?{...blankEquipment,...item}:({...blankEquipment,barcode}));
  };
  const pricingFrom=supplierPricingFrom;
  const beginFilter=(item=null)=>{
    setScanMode('');resetMessages();setInventorySearch('');setActiveSuggestion('');setSelectedFilterHint('');setCreateFilterInventory(false);setPricing(pricingFrom(inventoryItems.find(i=>i.id===item?.inventory_item_id)));
    setFilterDraft(item?{...blankFilter,...item,default_quantity:String(item.default_quantity||1),recommended_interval_days:item.recommended_interval_days==null?'':String(item.recommended_interval_days),inventory_item_id:item.inventory_item_id||''}:({...blankFilter}));
  };
  const openEquipment=item=>{lookupVersion.current++;setLookup(false);setDraft(null);setFilterDraft(null);setScanMode('');resetMessages();setSelectedId(item.id);};
  const goBack=()=>{lookupVersion.current++;setLookup(false);setDraft(null);setFilterDraft(null);setScanMode('');setSelectedId(null);resetMessages();};
  const cancelEditor=()=>{lookupVersion.current++;setLookup(false);setDraft(null);setFilterDraft(null);setScanMode('');resetMessages();};
  const updateEquipment=(key,value)=>setDraft(current=>({...current,[key]:value}));
  const updateFilter=(key,value)=>setFilterDraft(current=>({...current,[key]:value}));
  const textOrNull=value=>String(value||'').trim()||null;
  const normalize=value=>String(value||'').trim().toLowerCase();
  const draftBarcodeMatch=draft?.barcode&&equipment.find(item=>item.id!==draft.id&&String(item.barcode||'').trim()===String(draft.barcode).trim());
  const draftModelMatch=draft?.manufacturer&&draft?.model_number&&equipment.find(item=>item.id!==draft.id&&normalize(item.manufacturer)===normalize(draft.manufacturer)&&normalize(item.model_number)===normalize(draft.model_number));
  const duplicate=draftBarcodeMatch||draftModelMatch;
  const linkedInventory=filterDraft?.inventory_item_id&&inventoryItems.find(i=>i.id===filterDraft.inventory_item_id);
  const inventoryMatches=inventoryItems.filter(i=>i.id===filterDraft?.inventory_item_id||[i.name,i.description,i.barcode].map(normalize).join(' ').includes(normalize(inventorySearch)));
  const filterBarcodeMatch=filterDraft?.barcode&&inventoryItems.find(i=>String(i.barcode||'').trim()===String(filterDraft.barcode).trim());
  const chooseInventory=id=>{
    const item=inventoryItems.find(i=>i.id===id);
    const spec=item&&specs.find(f=>f.active!==false&&(f.inventory_item_id===id||item.barcode&&normalize(f.barcode)===normalize(item.barcode))&&f.id!==filterDraft?.id);
    if(spec){useFilterSuggestion('filter',spec,item);return;}
    setFilterDraft(current=>({...current,inventory_item_id:id,barcode:item?.barcode||current.barcode||'',name:item?.name||current.name||''}));setPricing(pricingFrom(item));setActiveSuggestion('');setSelectedFilterHint(item?'Inventory selected: '+item.name+' · saved pricing loaded.':'');
  };
  const updateRecommended=(key,value)=>setRecommended(current=>({...current,[key]:value}));
  const recommendedInventory=inventoryItems.find(i=>i.id===recommended.inventory_item_id);
  const chooseRecommendedInventory=id=>{
    const item=inventoryItems.find(i=>i.id===id);
    const spec=item&&specs.find(f=>f.active!==false&&(f.inventory_item_id===id||item.barcode&&normalize(f.barcode)===normalize(item.barcode)));
    if(spec){useFilterSuggestion('recommended',spec,item);return;}
    setRecommended(current=>({...current,inventory_item_id:id,name:item?.name||current.name||'',barcode:item?.barcode||current.barcode||''}));setPricing(pricingFrom(item));setActiveSuggestion('');setSelectedFilterHint(item?'Inventory selected: '+item.name+' · saved pricing loaded.':'');
  };
  const compactCatalog=value=>normalize(value).replace(/[×✕]/g,'x').replace(/[^a-z0-9]/g,'');
  const catalogScore=(query,primary,values)=>{
    const q=normalize(query);if(q.length<2)return 0;
    const p=normalize(primary),raw=values.map(normalize).join(' '),compact=compactCatalog(q);
    if(p===q)return 100;
    if(p.startsWith(q))return 80;
    if(p.includes(q))return 60;
    if(q.split(/\s+/).every(word=>raw.includes(word)))return 40;
    if(compact.length>=3&&values.some(value=>compactCatalog(value).includes(compact)))return 30;
    return 0;
  };
  const activeInventoryFor=spec=>{
    const linked=inventoryItems.find(i=>i.id===spec?.inventory_item_id&&i.active!==false);
    return linked||inventoryItems.find(i=>i.active!==false&&spec?.barcode&&normalize(i.barcode)===normalize(spec.barcode));
  };
  const savedFilterFields=spec=>({
    name:spec.name||'',filter_manufacturer:spec.filter_manufacturer||'',filter_part_number:spec.filter_part_number||'',
    filter_size:spec.filter_size||'',filter_rating:spec.filter_rating||'',barcode:spec.barcode||'',
    maintenance_action:spec.maintenance_action||'inspect',recommended_interval:spec.recommended_interval||'',
    recommended_interval_days:spec.recommended_interval_days==null?'':String(spec.recommended_interval_days),
    instructions_url:spec.instructions_url||'',product_url:spec.product_url||''
  });
  const useFilterSuggestion=(mode,spec,item)=>{
    // An inventory-only search result should also reuse a compatible saved specification when available.
    if(!spec&&item)spec=specs.find(f=>f.active!==false&&(f.inventory_item_id===item.id||item.barcode&&normalize(f.barcode)===normalize(item.barcode)));
    const product=item||activeInventoryFor(spec);
    if(pricing.dirty&&!window.confirm('Select this saved filter and replace the unsaved pricing currently entered?'))return;
    if(mode==='filter'&&spec?.equipment_id===selectedId&&spec.id!==filterDraft?.id){
      if(filterDraft?.id&&!window.confirm('Open the other saved filter specification instead of editing this one?'))return;
      beginFilter(spec);setNotice('This filter is already saved for this equipment. You can edit the existing specification.');return;
    }
    const update=mode==='recommended'?setRecommended:setFilterDraft;
    update(current=>{
      if(!current)return current;
      const base=current.inventory_item_id&&current.inventory_item_id!==product?.id?blankFilter:current;
      const details=spec?savedFilterFields(spec):{...savedFilterFields(base),name:product?.name||base.name||'',maintenance_action:base.maintenance_action||(mode==='recommended'?'replace':'inspect')};
      return {...current,...details,barcode:product?.barcode||details.barcode||'',inventory_item_id:product?.id||'',...(mode==='recommended'?{create_inventory:!product}:{})};
    });
    if(mode==='filter')setCreateFilterInventory(false);
    setPricing(pricingFrom(product));setActiveSuggestion('');setInventorySearch('');resetMessages();
    setSelectedFilterHint('Loaded '+(spec?.name||product?.name||'saved filter')+(product?' · inventory price $'+Number(product.selling_price||0).toFixed(2):' · saved specifications')+'. Confirm compatibility.');
    setNotice(product?'Saved filter selected and inventory pricing loaded. Confirm compatibility with this appliance.':'Saved filter details loaded. Confirm compatibility and maintenance recommendations before saving.');
  };
  const equipmentSuggestions=(key,value)=>equipment.filter(item=>item.active!==false&&item.id!==draft?.id).map(item=>({item,score:catalogScore(value,item[key],[item.name,item.equipment_type,item.manufacturer,item.model_number,item.manufacturer_part_number,item.serial_number,item.barcode])})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(a.item.name).localeCompare(String(b.item.name))).slice(0,5);
  const filterSuggestions=(key,value,mode)=>{
    const current=mode==='recommended'?recommended:filterDraft;
    const results=specs.filter(spec=>spec.active!==false&&spec.id!==current?.id).map(spec=>{
      const item=activeInventoryFor(spec);
      return {spec,item,score:catalogScore(value,spec[key],[spec.name,spec.filter_manufacturer,spec.filter_part_number,spec.filter_size,spec.filter_rating,spec.barcode,item?.name,item?.description,item?.barcode])};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
    const used=new Set(),deduped=[];
    for(const result of results){
      const f=result.spec;
      const identity=result.item?.id?'inventory:'+result.item.id:f.barcode?'barcode:'+normalize(f.barcode):f.filter_manufacturer&&f.filter_part_number?'part:'+normalize(f.filter_manufacturer)+'|'+normalize(f.filter_part_number):'spec:'+f.id;
      if(used.has(identity))continue;used.add(identity);deduped.push(result);
    }
    for(const item of inventoryItems){
      if(item.active===false||used.has('inventory:'+item.id))continue;
      const score=catalogScore(value,key==='barcode'?item.barcode:item.name,[item.name,item.description,item.barcode]);
      if(score>0)deduped.push({spec:null,item,score});
    }
    return deduped.sort((a,b)=>b.score-a.score||Number(!!b.spec)-Number(!!a.spec)).slice(0,6);
  };
  const hasRecommended=!![recommended.name,recommended.filter_manufacturer,recommended.filter_part_number,recommended.filter_size,recommended.barcode,recommended.inventory_item_id,recommended.recommended_interval,recommended.instructions_url,recommended.product_url].some(v=>String(v||'').trim());
  const scanResult=async code=>{
    const mode=scanMode;setScanMode('');setActiveSuggestion('');resetMessages();
    if(!code){setError('No barcode was read. Please try again.');return;}
    if(mode==='recommended'||mode==='filter'){
      const product=inventoryItems.find(i=>i.active!==false&&normalize(i.barcode)===normalize(code));
      const known=(mode==='filter'&&filterDraft?.id&&normalize(filterDraft.barcode)===normalize(code)?filterDraft:null)||specs.find(i=>i.active!==false&&normalize(i.barcode)===normalize(code)&&i.id!==filterDraft?.id);
      if(product||known){useFilterSuggestion(mode,known,product);return;}
      const current=mode==='recommended'?recommended:filterDraft;
      const existing=inventoryItems.find(i=>i.id===current?.inventory_item_id);
      const mismatched=existing?.barcode&&normalize(existing.barcode)!==normalize(code);
      const update=mode==='recommended'?setRecommended:setFilterDraft;
      update(old=>old?({...old,barcode:code,...(mismatched?{inventory_item_id:''}:{})}):old);
      if(mismatched)setPricing(blankPricing);
      setNotice('Filter barcode captured. Enter its name or part number, or choose a saved filter.');
      return;
    }
    const match=equipment.find(item=>String(item.barcode||'').trim()===code);
    if(match&&mode==='list'){openEquipment(match);setNotice('Existing equipment found.');return;}
    if(mode==='list')beginEquipment(null,code);else setDraft(current=>current?({...current,barcode:code}):current);
    if(match){setNotice('This barcode belongs to equipment already in your catalog. Open the existing record below.');return;}
    const version=++lookupVersion.current;
    setLookup(true);setNotice('Barcode captured. Looking for product information…');
    const product=await lookupEquipmentUPC(code);
    if(version!==lookupVersion.current)return;
    setLookup(false);
    if(product){
      setDraft(current=>current&&current.barcode===code?({...current,name:current.name||product.name,manufacturer:current.manufacturer||product.brand}):current);
      setNotice('Product listing found. Confirm the manufacturer, model and part number from the equipment label before saving.');
    }else setNotice('Barcode captured. No verified product listing found; enter the equipment details manually.');
  };
  const {valid:validPricing,landed:landedCost}=supplierPricingInfo(pricing);
  const pricingPayload=()=>supplierPricingPayload(pricing);
  const newInventoryPrice=()=>pricing.dirty?{purchase_cost:landedCost,...pricingPayload()}:{purchase_cost:0,selling_price:0};
  const updatePriceField=(key,value)=>setPricing(current=>changeSupplierPricing(current,key,value));
  const saveLinkedPrice=async(id)=>{
    if(!pricing.dirty)return;
    const updated=await onUpdateInventoryPricing(id,pricingPayload());
    if(!updated)throw new Error('Could not save inventory pricing. Check that the pricing database update has been run and the product is active.');
    setPricing(pricingFrom(updated));
  };
  const saveEquipment=async e=>{
    e.preventDefault();if(saving||lookup||duplicate)return;
    const type=String(draft.equipment_type||'').trim();
    const modelOrPart=String(draft.model_number||'').trim()||String(draft.manufacturer_part_number||'').trim();
    const generatedName=[draft.manufacturer,modelOrPart,type].map(v=>String(v||'').trim()).filter(Boolean).join(' ');
    const name=modelOrPart?generatedName:String(draft.name||'').trim()||generatedName;
    const url=catalogSafeUrl(draft.manufacturer_url);
    if(!type){setError('Enter an equipment type.');return;}
    if(draft.manufacturer_url&&!url){setError('Enter a complete manufacturer link beginning with https:// or http://.');return;}
    const filterName=String(recommended.name||'').trim()||[recommended.filter_manufacturer,recommended.filter_part_number].filter(Boolean).join(' ').trim()||recommendedInventory?.name||'';
    const filterCode=textOrNull(recommended.barcode);
    const instructions=catalogSafeUrl(recommended.instructions_url),productUrl=catalogSafeUrl(recommended.product_url);
    if((hasRecommended||pricing.dirty)&&!filterName){setError('Enter the recommended filter name or part number.');return;}
    if(pricing.dirty&&(!validPricing||!hasRecommended||(!recommended.inventory_item_id&&!recommended.create_inventory))){setError('Enter valid non-negative pricing and select or create an inventory product.');return;}
    if(hasRecommended&&((recommended.instructions_url&&!instructions)||(recommended.product_url&&!productUrl))){setError('Enter complete filter links beginning with https:// or http://.');return;}
    if(hasRecommended&&recommendedInventory?.barcode&&filterCode&&String(recommendedInventory.barcode).trim()!==filterCode){setError('The filter barcode does not match the selected inventory product. Check the link or barcode.');return;}
    if(hasRecommended&&loadingInventory&&(recommended.create_inventory||recommended.inventory_item_id)){setError('Inventory is still loading. Please try saving again in a moment.');return;}
    setSaving(true);resetMessages();
    let equipmentSaved=false;
    try{
      const payload={name,equipment_type:type,manufacturer:textOrNull(draft.manufacturer),model_number:textOrNull(draft.model_number),serial_number:textOrNull(draft.serial_number),manufacturer_part_number:textOrNull(draft.manufacturer_part_number),barcode:textOrNull(draft.barcode),manufacturer_url:url||null,notes:textOrNull(draft.notes),updated_at:new Date().toISOString()};
      const query=draft.id?supabase.from('equipment_catalog').update(payload).eq('id',draft.id).select().single():supabase.from('equipment_catalog').insert(payload).select().single();
      const {data,error}=await query;if(error)throw error;
      equipmentSaved=true;setEquipment(current=>sorted([...current.filter(i=>i.id!==data.id),data]));setSelectedId(data.id);
      // Keep the saved equipment ID and any created inventory link on a partial failure, so retry cannot create another equipment record.
      setDraft(current=>({...current,...data}));
      let message='Equipment saved.';
      if(hasRecommended){
        const {data:existingSpecs,error:specError}=await supabase.from('equipment_filter_specs').select('*').eq('equipment_id',data.id);
        if(specError)throw specError;
        const matching=(existingSpecs||[]).find(f=>(filterCode&&normalize(f.barcode)===normalize(filterCode))||
          (recommended.filter_part_number&&normalize(f.filter_part_number)===normalize(recommended.filter_part_number))||
          (recommended.inventory_item_id&&f.inventory_item_id===recommended.inventory_item_id)||
          (!filterCode&&!recommended.filter_part_number&&normalize(f.name)===normalize(filterName)));
        if(matching){
          setSpecs(current=>sorted([...current.filter(i=>i.id!==matching.id),matching]));
          if(pricing.dirty){throw new Error('This filter already exists. Open its filter specification to update inventory pricing.');}
          message='Equipment saved. This filter is already in the catalog; open its filter specification to edit it or change its inventory link.';
        }else{
          let inventoryId=recommended.inventory_item_id||null;
          const hadInventoryLink=!!inventoryId;
          if(!inventoryId&&recommended.create_inventory){
            // Reuse exact barcode matches before creating a new zero-stock item.
            if(filterCode){
              const existing=await supabase.from('inventory_items').select('*').eq('barcode',filterCode).limit(1).maybeSingle();
              if(existing.error)throw existing.error;
              if(existing.data){if(existing.data.active===false)throw new Error('This barcode belongs to an inactive inventory item. Restore it in Inventory or save the filter without an inventory link.');inventoryId=existing.data.id;}
            }
            // A previously cataloged identical filter part can also reuse the existing product.
            if(!inventoryId&&recommended.filter_part_number&&recommended.filter_manufacturer){
              const known=specs.find(f=>f.active!==false&&f.inventory_item_id&&normalize(f.filter_part_number)===normalize(recommended.filter_part_number)&&normalize(f.filter_manufacturer)===normalize(recommended.filter_manufacturer)&&(!filterCode||!f.barcode||normalize(f.barcode)===normalize(filterCode)));
              const item=inventoryItems.find(i=>i.id===known?.inventory_item_id&&i.active!==false&&(!filterCode||!i.barcode||normalize(i.barcode)===normalize(filterCode)));
              if(item)inventoryId=item.id;
            }
            if(inventoryId&&pricing.dirty){
              setRecommended(current=>({...current,inventory_item_id:inventoryId,create_inventory:false}));
              throw new Error('An existing inventory product was found. Review the product and pricing, then save again to confirm the update.');
            }
            if(!inventoryId){
              const saved=await onSaveInventory({name:filterName,description:[recommended.filter_manufacturer,recommended.filter_part_number,recommended.filter_size].filter(Boolean).join(' · '),barcode:filterCode||'',...newInventoryPrice(),quantity_on_hand:0,reorder_level:0});
              if(!saved?.id)throw new Error('Could not create the inventory product.');
              inventoryId=saved.id;
            }
            setRecommended(current=>({...current,inventory_item_id:inventoryId,create_inventory:false}));
          }
          if(hadInventoryLink&&pricing.dirty)await saveLinkedPrice(inventoryId);
          const filterPayload={equipment_id:data.id,name:filterName,filter_manufacturer:textOrNull(recommended.filter_manufacturer),filter_part_number:textOrNull(recommended.filter_part_number),filter_size:textOrNull(recommended.filter_size),filter_rating:textOrNull(recommended.filter_rating),barcode:filterCode,maintenance_action:recommended.maintenance_action,recommended_interval:textOrNull(recommended.recommended_interval),recommended_interval_days:recommended.recommended_interval_days?Number(recommended.recommended_interval_days):null,default_quantity:1,instructions_url:instructions||null,product_url:productUrl||null,inventory_item_id:inventoryId};
          const {data:savedFilter,error:filterError}=await supabase.from('equipment_filter_specs').insert(filterPayload).select().single();
          if(filterError)throw filterError;
          setSpecs(current=>sorted([...current.filter(i=>i.id!==savedFilter.id),savedFilter]));
          message=inventoryId?'Equipment and recommended filter saved and linked to inventory.':'Equipment and recommended filter saved.';
        }
      }
      setDraft(null);setNotice(message);
    }catch(e){setError(equipmentSaved?'Equipment saved, but the recommended filter could not be saved. Your entries are still here; correct the issue and save again. '+(e.message||''):e.code==='23505'?'This model or barcode is already in your catalog. Search for the existing record.':e.message||'Could not save equipment.');}
    finally{setSaving(false);}
  };
  const saveFilter=async e=>{
    e.preventDefault();if(saving||!selected)return;
    const name=String(filterDraft.name||'').trim(),quantity=Number(filterDraft.default_quantity),days=filterDraft.recommended_interval_days===''||filterDraft.recommended_interval_days==null?null:Number(filterDraft.recommended_interval_days);
    const instructions=catalogSafeUrl(filterDraft.instructions_url),product=catalogSafeUrl(filterDraft.product_url);
    if(!name||!Number.isInteger(quantity)||quantity<1||(days!==null&&(!Number.isInteger(days)||days<1))){setError('Enter a filter name and valid quantities or intervals.');return;}
    if((filterDraft.instructions_url&&!instructions)||(filterDraft.product_url&&!product)){setError('Enter complete links beginning with https:// or http://.');return;}
    if(pricing.dirty&&(!validPricing||(!filterDraft.inventory_item_id&&!createFilterInventory))){setError('Enter valid non-negative pricing and select or create an inventory product.');return;}
    if(loadingInventory&&(filterDraft.inventory_item_id||createFilterInventory)){setError('Inventory is still loading. Please try again.');return;}
    setSaving(true);resetMessages();
    try{
      let inventoryId=filterDraft.inventory_item_id||null;
      const code=textOrNull(filterDraft.barcode);
      if(inventoryId&&linkedInventory?.barcode&&code&&normalize(linkedInventory.barcode)!==normalize(code))throw new Error('The filter barcode does not match the linked inventory product.');
      if(!inventoryId&&createFilterInventory){
        if(code){
          const existing=await supabase.from('inventory_items').select('*').eq('barcode',code).limit(1).maybeSingle();
          if(existing.error)throw existing.error;
          if(existing.data){
            if(existing.data.active===false)throw new Error('This barcode belongs to an inactive inventory product.');
            inventoryId=existing.data.id;setFilterDraft(current=>({...current,inventory_item_id:inventoryId}));setCreateFilterInventory(false);
            if(pricing.dirty)throw new Error('An existing inventory product was found. Review pricing and save again to confirm the update.');
          }
        }
        if(!inventoryId){
          const saved=await onSaveInventory({name,description:[filterDraft.filter_manufacturer,filterDraft.filter_part_number,filterDraft.filter_size,filterDraft.filter_rating].filter(Boolean).join(' · '),barcode:code||'',...newInventoryPrice(),quantity_on_hand:0,reorder_level:0});
          if(!saved?.id)throw new Error('Could not create the inventory product.');
          inventoryId=saved.id;setFilterDraft(current=>({...current,inventory_item_id:inventoryId}));setCreateFilterInventory(false);setPricing(pricingFrom(saved));
        }
      }else if(inventoryId&&pricing.dirty)await saveLinkedPrice(inventoryId);
      const payload={equipment_id:selected.id,name,filter_manufacturer:textOrNull(filterDraft.filter_manufacturer),filter_part_number:textOrNull(filterDraft.filter_part_number),filter_size:textOrNull(filterDraft.filter_size),filter_rating:textOrNull(filterDraft.filter_rating),barcode:textOrNull(filterDraft.barcode),maintenance_action:filterDraft.maintenance_action,recommended_interval:textOrNull(filterDraft.recommended_interval),recommended_interval_days:days,default_quantity:quantity,instructions_url:instructions||null,product_url:product||null,inventory_item_id:inventoryId,notes:textOrNull(filterDraft.notes),updated_at:new Date().toISOString()};
      const query=filterDraft.id?supabase.from('equipment_filter_specs').update(payload).eq('id',filterDraft.id).select().single():supabase.from('equipment_filter_specs').insert(payload).select().single();
      const {data,error}=await query;if(error)throw error;
      setSpecs(current=>sorted([...current.filter(i=>i.id!==data.id),data]));setFilterDraft(null);setNotice('Filter specification saved.');
    }catch(e){setError(e.message||'Could not save filter.');}
    finally{setSaving(false);}
  };
  const setActive=async(item,table)=>{
    if(saving)return;
    if(item.active&&!window.confirm('Archive this catalog record? It will stay available in your archived records. No inventory or financial records will change.'))return;
    setSaving(true);resetMessages();
    try{
      const {data,error}=await supabase.from(table).update({active:!item.active,updated_at:new Date().toISOString()}).eq('id',item.id).select().single();
      if(error)throw error;
      (table==='equipment_catalog'?setEquipment:setSpecs)(current=>sorted([...current.filter(i=>i.id!==data.id),data]));
      setNotice(data.active?'Catalog record restored.':'Catalog record archived.');
    }catch(e){setError(e.message||'Could not update catalog record.');}
    finally{setSaving(false);}
  };
  const scanner=scanMode?<EquipmentBarcodeScanner key={scanMode} onResult={scanResult} onClose={()=>setScanMode('')}/>:null;
  const status=<>{notice&&<p role="status" className="notice">{notice}</p>}{error&&<p className="form-error" role="alert">{error}</p>}</>;
  const manualSearch=(manufacturer,model,type)=>'https://www.google.com/search?q='+encodeURIComponent([manufacturer,model,type,'manufacturer manual and maintenance instructions'].filter(Boolean).join(' '));
  const searchField=(mode,key,label,value,update,placeholder='',type='text',required=false)=>{
    const target=mode+':'+key;
    const canSuggest=mode==='equipment'?['manufacturer','model_number','serial_number','manufacturer_part_number','barcode'].includes(key):['name','filter_manufacturer','filter_part_number','filter_size','filter_rating','barcode'].includes(key);
    const matches=canSuggest&&activeSuggestion===target?(mode==='equipment'?equipmentSuggestions(key,value):filterSuggestions(key,value,mode)):[];
    return <div key={target} data-catalog-search={target} style={{minWidth:0}}>
      <label className="payment-input-label">{label}<input type={type} required={required} value={value??''} onFocus={()=>setActiveSuggestion(canSuggest?target:'')} onChange={e=>{update(key,e.target.value);setActiveSuggestion(canSuggest?target:'');}} onKeyDown={e=>{if(e.key==='Escape')setActiveSuggestion('');}} placeholder={placeholder} maxLength={type==='url'?2048:300} disabled={saving} autoComplete={canSuggest?'off':undefined}/></label>
      {matches.length>0&&<div style={{margin:'-4px 0 12px',border:'1px solid #d8e0da',borderRadius:8,background:'#fff',overflow:'hidden'}}><p style={{fontSize:12,fontWeight:600,margin:'8px 10px'}}>Saved matches</p>
        {matches.map(result=>{
          if(mode==='equipment'){
            const item=result.item;
            return <button key={item.id} type="button" disabled={saving||lookup} onClick={()=>{if((hasRecommended||draft?.id)&&!window.confirm('Open this saved equipment model? Unsaved changes in the current form will be discarded.'))return;setActiveSuggestion('');openEquipment(item);setNotice('Saved model opened.');}} style={{display:'block',width:'100%',textAlign:'left',padding:'11px 10px',background:'#fff',border:0,borderTop:'1px solid #e1e6e2',color:'#253b2b',whiteSpace:'normal',cursor:'pointer'}}><strong>{item.name}</strong><small style={{display:'block',marginTop:3,overflowWrap:'anywhere'}}>{[item.manufacturer,item.model_number,item.manufacturer_part_number].filter(Boolean).join(' · ')} · Open saved model</small></button>;
          }
          const {spec,item}=result;
          const source=equipment.find(e=>e.id===spec?.equipment_id);
          return <button key={spec?'spec-'+spec.id:'item-'+item.id} type="button" disabled={saving} onClick={()=>useFilterSuggestion(mode,spec,item)} style={{display:'block',width:'100%',textAlign:'left',padding:'11px 10px',background:'#fff',border:0,borderTop:'1px solid #e1e6e2',color:'#253b2b',whiteSpace:'normal',cursor:'pointer'}}><strong style={{overflowWrap:'anywhere'}}>{spec?.name||item?.name}</strong><small style={{display:'block',marginTop:3,overflowWrap:'anywhere'}}>{spec?[spec.filter_manufacturer,spec.filter_part_number,spec.filter_size,spec.filter_rating].filter(Boolean).join(' · '):item?.description||item?.barcode||'Inventory product'}{item?' · $'+Number(item.selling_price||0).toFixed(2):''}</small>{source&&<small style={{display:'block',marginTop:2,color:'#52675a'}}>Saved for {source.name}</small>}</button>;
        })}
      </div>}
    </div>;
  };
  const field=(value,key,label,placeholder='',type='text')=>searchField('equipment',key,label,value,updateEquipment,placeholder,type);
  const filterField=(key,label,placeholder='',type='text',required=false)=>searchField('filter',key,label,filterDraft[key],updateFilter,placeholder,type,required);
  const pricingFields=item=><SupplierPricingFields item={item} pricing={pricing} onChange={updatePriceField} disabled={saving}/>;
  const recommendedField=(key,label,placeholder='',type='text')=>searchField('recommended',key,label,recommended[key],updateRecommended,placeholder,type);
  if(loading||loadError)return <><PageHeading eyebrow="REUSABLE EQUIPMENT" title="Equipment catalog" desc="Keep appliance models and compatible filters in one place."/>
    {loading?<div className="empty">Loading equipment catalog…</div>:<div className="panel"><p role="alert">{loadError}</p><button type="button" className="secondary" onClick={()=>setRefresh(v=>v+1)}>Retry</button></div>}</>;
  if(draft)return <><PageHeading eyebrow="EQUIPMENT CATALOG" title={draft.id?'Edit equipment':'Add equipment'} desc="Save product information once and reuse it at future homes."/>
    <button type="button" className="text-button" onClick={cancelEditor} disabled={saving}>‹ Back to catalog</button>
    <form className="panel" onSubmit={saveEquipment}>
      <button type="button" className="secondary" disabled={saving||lookup} onClick={()=>setScanMode('equipment')}><ScanLine size={17}/> Scan barcode</button>
      {scanner}
      {status}
      {duplicate&&<div className="proposal-review"><strong>Existing equipment found</strong><p>{duplicate.name} {duplicate.model_number||''}</p><button type="button" className="secondary" onClick={()=>openEquipment(duplicate)}>Open existing equipment</button></div>}
      <label className="payment-input-label">Equipment type (required)<input list="catalog-equipment-types" required value={draft.equipment_type||''} onChange={e=>updateEquipment('equipment_type',e.target.value)} placeholder="Furnace, refrigerator, dishwasher…"/><datalist id="catalog-equipment-types">{Array.from(new Set(['Furnace / HVAC','Refrigerator','Dishwasher','Washing machine','Dryer','Range hood','Reverse osmosis system','Whole-house water filter','Air purifier','Other equipment',...equipment.filter(e=>e.active!==false).map(e=>e.equipment_type).filter(Boolean)])).map(type=><option key={type} value={type}/>)}</datalist></label>
      {field(draft.manufacturer,'manufacturer','Manufacturer','Brand')}
      {field(draft.model_number,'model_number','Model number','From the manufacturer label')}
      {field(draft.serial_number,'serial_number','Serial number (reference only)','Unique serial number from this appliance')}
      <p className="payment-help">The serial number belongs to this individual appliance and will not be copied into other homes.</p>
      {field(draft.manufacturer_part_number,'manufacturer_part_number','Manufacturer part number','Manufacturer item or part number')}
      {field(draft.barcode,'barcode','Product barcode','Scan or enter barcode')}
      {field(draft.manufacturer_url,'manufacturer_url','Official manufacturer instructions link','https://…','url')}
      {(draft.manufacturer||draft.model_number||draft.manufacturer_part_number)&&<p><a href={manualSearch(draft.manufacturer,draft.model_number||draft.manufacturer_part_number,draft.equipment_type)} target="_blank" rel="noopener noreferrer">Find manufacturer instructions ↗</a></p>}
      <label className="payment-input-label">General equipment notes<textarea rows={3} value={draft.notes||''} onChange={e=>updateEquipment('notes',e.target.value)} placeholder="Reusable notes about this model, not customer information."/></label>
      <section className="proposal-review">
        <strong>Recommended filter (optional)</strong>
        <p>Start typing a filter name, model or size to find saved matches, or enter a new filter.</p>
        <button type="button" className="secondary" disabled={saving||lookup} onClick={()=>setScanMode('recommended')}><ScanLine size={17}/> Scan filter barcode</button>
        {recommendedField('name','Filter name','Refrigerator water filter')}
        {selectedFilterHint&&<p role="status" className="payment-help" style={{color:'#365843',fontWeight:600}}>{selectedFilterHint}</p>}
        {recommendedField('filter_manufacturer','Filter manufacturer','Brand')}
        {recommendedField('filter_part_number','Filter model / part number','Manufacturer part number')}
        {recommendedField('filter_size','Filter size / dimensions','If applicable')}
        {recommended.filter_rating&&recommendedField('filter_rating','Rating / specification','MERV, HEPA, micron rating…')}
        {recommendedField('barcode','Filter barcode','Scan or enter barcode')}
        <label className="payment-input-label">Maintenance action<select value={recommended.maintenance_action} onChange={e=>updateRecommended('maintenance_action',e.target.value)} disabled={saving}>{Object.entries(actionLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        {recommendedField('recommended_interval','Manufacturer recommendation','e.g., every 6 months or as indicated')}
        {recommended.recommended_interval_days!==''&&recommended.recommended_interval_days!=null&&<label className="payment-input-label">Interval in days (optional)<input type="number" min="1" step="1" value={recommended.recommended_interval_days} onChange={e=>updateRecommended('recommended_interval_days',e.target.value)} disabled={saving}/></label>}
        {recommendedField('instructions_url','Filter instructions link','https://…','url')}
        {recommendedField('product_url','Replacement product link','https://…','url')}
        <label className="payment-input-label">Search inventory<input type="search" value={inventorySearch} onChange={e=>setInventorySearch(e.target.value)} placeholder="Name, part number or barcode" disabled={saving||loadingInventory}/></label>
        <label className="payment-input-label">Link existing inventory product<select disabled={saving||loadingInventory} value={recommended.inventory_item_id||''} onChange={e=>chooseRecommendedInventory(e.target.value)}><option value="">No existing product selected</option>{inventoryItems.filter(i=>i.id===recommended.inventory_item_id||(i.active!==false&&[i.name,i.description,i.barcode].map(normalize).join(' ').includes(normalize(inventorySearch)))).map(i=><option key={i.id} value={i.id}>{i.name} · {i.quantity_on_hand} in stock</option>)}</select></label>
        {recommended.inventory_item_id?<p>Linked to {recommendedInventory?.name||'existing inventory product'}.</p>:<><label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" checked={recommended.create_inventory} onChange={e=>{updateRecommended('create_inventory',e.target.checked);if(!e.target.checked)setPricing(blankPricing);}} disabled={saving} style={{width:'auto'}}/> Add to inventory when saving</label><p className="payment-help">New products start at zero stock. Record a purchase before using inventory on a work card.</p></>}
        {hasRecommended&&(recommended.inventory_item_id||recommended.create_inventory)&&pricingFields(recommendedInventory)}
      </section>
      <div className="modal-actions" style={{flexWrap:'wrap'}}><button type="button" className="secondary" disabled={saving} onClick={cancelEditor}>Cancel</button><button className="primary" type="submit" disabled={saving||lookup||!!duplicate}>{saving?'Saving…':hasRecommended?'Save equipment & filter':'Save equipment'}</button></div>
    </form></>;
  if(selected&&filterDraft)return <><PageHeading eyebrow="EQUIPMENT CATALOG" title={filterDraft.id?'Edit filter specification':'Add filter specification'} desc={selected.name}/>
    <button type="button" className="text-button" disabled={saving} onClick={cancelEditor}>‹ Back to equipment</button>
    <form className="panel" onSubmit={saveFilter}>
      <div className="proposal-review" style={{marginTop:0}}><strong>{selected.name}</strong>{selected.model_number&&<p>Model: {selected.model_number}</p>}{selected.manufacturer_part_number&&<p>Manufacturer part number: {selected.manufacturer_part_number}</p>}{selected.serial_number&&<p>Reference serial: {selected.serial_number}</p>}</div>
      <button type="button" className="secondary" disabled={saving} onClick={()=>setScanMode('filter')}><ScanLine size={17}/> Scan filter barcode</button>
      {scanner}{status}
      {filterField('name','Filter name (required)','Return air filter, water filter…','text',true)}
      {selectedFilterHint&&<p role="status" className="payment-help" style={{color:'#365843',fontWeight:600}}>{selectedFilterHint}</p>}
      {filterField('filter_manufacturer','Filter manufacturer','Brand')}
      {filterField('filter_part_number','Filter model / part number','Part number')}
      <div className="form-grid">{filterField('filter_size','Size / dimensions','16 × 25 × 1')}{filterField('filter_rating','Rating / specification','MERV, HEPA, micron rating…')}</div>
      {filterField('barcode','Barcode','Scan or enter barcode')}
      <label className="payment-input-label">Maintenance action<select value={filterDraft.maintenance_action} onChange={e=>updateFilter('maintenance_action',e.target.value)}>{Object.entries(actionLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      {filterField('recommended_interval','Manufacturer interval / recommendation','e.g., as indicated or every 3 months')}
      <div className="form-grid"><label className="payment-input-label">Interval in days (optional)<input min="1" step="1" type="number" value={filterDraft.recommended_interval_days??''} onChange={e=>updateFilter('recommended_interval_days',e.target.value)} placeholder="Optional"/></label><label className="payment-input-label">Typical quantity<input min="1" step="1" type="number" required value={filterDraft.default_quantity} onChange={e=>updateFilter('default_quantity',e.target.value)}/></label></div>
      {filterField('instructions_url','Manufacturer instructions link','https://…','url')}
      <p><a href={manualSearch(filterDraft.filter_manufacturer||selected.manufacturer,filterDraft.filter_part_number||selected.model_number||selected.manufacturer_part_number,filterDraft.name)} target="_blank" rel="noopener noreferrer">Find filter instructions ↗</a></p>
      {filterField('product_url','Replacement product link','https://…','url')}
      <div className="proposal-review"><strong>Compatible inventory product</strong><p>Link a product without changing stock or charges.</p>
      {loadingInventory?<p>Loading inventory…</p>:<><label className="payment-input-label">Search inventory<input type="search" value={inventorySearch} onChange={e=>setInventorySearch(e.target.value)} placeholder="Name, barcode or description"/></label>
      <label className="payment-input-label">Link inventory item<select value={filterDraft.inventory_item_id||''} onChange={e=>chooseInventory(e.target.value)}><option value="">No inventory item linked</option>{inventoryMatches.map(i=><option key={i.id} value={i.id}>{i.name} · {i.quantity_on_hand} in stock{i.active===false?' (inactive)':''}</option>)}</select></label>
      {linkedInventory?<p>Linked to {linkedInventory.name} · {linkedInventory.quantity_on_hand} in stock</p>:filterBarcodeMatch?<button type="button" className="secondary" onClick={()=>chooseInventory(filterBarcodeMatch.id)}>Link barcode match: {filterBarcodeMatch.name}</button>:<label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" style={{width:'auto'}} checked={createFilterInventory} disabled={saving} onChange={e=>{setCreateFilterInventory(e.target.checked);if(!e.target.checked)setPricing(blankPricing);}}/> Create inventory product when saving</label>}
      {(filterDraft.inventory_item_id||createFilterInventory)&&pricingFields(linkedInventory)}</>}
      </div>
      <label className="payment-input-label">General filter notes<textarea rows={3} value={filterDraft.notes||''} onChange={e=>updateFilter('notes',e.target.value)} placeholder="Compatibility or manufacturer guidance"/></label>
      <div className="modal-actions" style={{flexWrap:'wrap'}}><button type="button" className="secondary" disabled={saving} onClick={cancelEditor}>Cancel</button><button type="submit" className="primary" disabled={saving}>{saving?'Saving…':'Save filter'}</button></div>
    </form></>;
  if(selected){
    const filters=specs.filter(f=>f.equipment_id===selected.id);
    return <><PageHeading eyebrow="EQUIPMENT CATALOG" title={selected.name} desc={[selected.manufacturer,selected.model_number,selected.equipment_type].filter(Boolean).join(' · ')}/>
      <button type="button" className="text-button" onClick={goBack} disabled={saving}>‹ All equipment</button>{status}
      <section className="panel"><div className="panel-title"><div><h3>Equipment information</h3>{!selected.active&&<p>Archived</p>}</div><button type="button" className="secondary" disabled={saving} onClick={()=>beginEquipment(selected)}>Edit</button></div>
      {selected.manufacturer_part_number&&<p><strong>Manufacturer part number:</strong> {selected.manufacturer_part_number}</p>}
      {selected.serial_number&&<p><strong>Reference serial number:</strong> {selected.serial_number}</p>}
      {selected.barcode&&<p><strong>Barcode:</strong> {selected.barcode}</p>}
      {catalogSafeUrl(selected.manufacturer_url)&&<p><a href={catalogSafeUrl(selected.manufacturer_url)} target="_blank" rel="noopener noreferrer">Manufacturer instructions ↗</a></p>}
      <p><a href={manualSearch(selected.manufacturer,selected.model_number||selected.manufacturer_part_number,selected.equipment_type)} target="_blank" rel="noopener noreferrer">Find manufacturer instructions ↗</a></p>
      {selected.notes&&<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{selected.notes}</p>}
      <button type="button" className="text-button" disabled={saving} onClick={()=>setActive(selected,'equipment_catalog')}>{selected.active?'Archive equipment':'Restore equipment'}</button></section>
      <div className="section-head"><div><h2>Compatible filters</h2><p>Reusable specifications for this appliance model.</p></div><button className="primary" type="button" disabled={saving||!selected.active} onClick={()=>beginFilter()}><Plus size={16}/> Add filter</button></div>
      {filters.length?filters.map(f=>{const inventory=inventoryItems.find(i=>i.id===f.inventory_item_id);return <section className="panel" key={f.id} style={{marginBottom:12}}>
        <div className="panel-title"><div><h3>{f.name} {!f.active?' · Archived':''}</h3><p>{[f.filter_manufacturer,f.filter_part_number,f.filter_size,f.filter_rating].filter(Boolean).join(' · ')}</p></div><button type="button" className="secondary" disabled={saving} onClick={()=>beginFilter(f)}>Edit</button></div>
        <p><strong>Maintenance:</strong> {actionLabels[f.maintenance_action]||'Inspect'}{f.recommended_interval?' · '+f.recommended_interval:f.recommended_interval_days?' · '+f.recommended_interval_days+' days':''} · {f.default_quantity} needed</p>
        {f.barcode&&<p><strong>Barcode:</strong> {f.barcode}</p>}
        {catalogSafeUrl(f.instructions_url)&&<p><a href={catalogSafeUrl(f.instructions_url)} target="_blank" rel="noopener noreferrer">Filter instructions ↗</a></p>}
        {catalogSafeUrl(f.product_url)&&<p><a href={catalogSafeUrl(f.product_url)} target="_blank" rel="noopener noreferrer">Replacement product ↗</a></p>}
        {inventory?<><p><strong>Inventory:</strong> {inventory.name} · {inventory.quantity_on_hand} in stock · ${Number(inventory.selling_price||0).toFixed(2)} selling price</p>{(inventory.supplier_unit_cost!=null||inventory.supplier_shipping_per_unit!=null)&&<p className="payment-help">Estimated landed cost: ${(Number(inventory.supplier_unit_cost||0)+Number(inventory.supplier_shipping_per_unit||0)).toFixed(2)} per filter</p>}</>:<p>No inventory product linked.</p>}
        {f.notes&&<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{f.notes}</p>}
        <button type="button" className="text-button" disabled={saving} onClick={()=>setActive(f,'equipment_filter_specs')}>{f.active?'Archive filter':'Restore filter'}</button>
      </section>;}):<div className="empty"><Package size={24}/><strong>No filter specifications yet</strong><span>Add the filters this equipment uses.</span></div>}
    </>;
  }
  const q=normalize(search);
  const visible=equipment.filter(item=>(archived||item.active!==false)&&(
    [item.name,item.equipment_type,item.manufacturer,item.model_number,item.manufacturer_part_number,item.serial_number,item.barcode].map(normalize).join(' ').includes(q)||
    specs.some(f=>f.equipment_id===item.id&&[f.name,f.filter_part_number,f.filter_size,f.barcode].map(normalize).join(' ').includes(q))
  ));
  return <><PageHeading eyebrow="REUSABLE EQUIPMENT" title="Equipment catalog" desc="Search or scan appliance models and compatible filters."/>
    <div className="modal-actions" style={{justifyContent:'flex-start',flexWrap:'wrap'}}><button type="button" className="primary" onClick={()=>beginEquipment()}><Plus size={16}/> Add equipment</button><button type="button" className="secondary" onClick={()=>{resetMessages();setScanMode('list');}}><ScanLine size={17}/> Scan barcode</button></div>
    {scanner}{status}
    <label className="payment-input-label">Search equipment<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Model, serial, part number, filter or barcode"/></label>
    <label style={{display:'flex',alignItems:'center',gap:8,margin:'10px 0 16px'}}><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/> Show archived equipment</label>
    <div className="section-head"><h2>Equipment models</h2><span>{visible.length} found</span></div>
    {visible.length?<div className="payment-list">{visible.map(item=><button type="button" className="payment-row" key={item.id} onClick={()=>openEquipment(item)}><span className="payment-row-main"><strong>{item.name}{!item.active?' · Archived':''}</strong><small>{[item.manufacturer,item.model_number,item.equipment_type].filter(Boolean).join(' · ')} · {specs.filter(f=>f.equipment_id===item.id&&f.active).length} filters</small></span><span className="calendar-open">Details ›</span></button>)}</div>:<div className="empty"><Wrench size={24}/><strong>{q?'No matching equipment':'No equipment yet'}</strong><span>{q?'Try a different search or add a new model.':'Scan a barcode or add your first equipment model.'}</span></div>}
  </>;
}

function InventoryPage({ items, loading, onSave, onUpdateInventoryPricing, purchases = [], loadingPurchases = false, onRecordPurchase, adjustments = [], loadingAdjustments = false, onRecordAdjustment, materials = [], loadingMaterials = false, jobs = [] }) {
  const blank={name:'',description:'',purchase_cost:'',selling_price:'',quantity_on_hand:'',reorder_level:'',barcode:''};
  const [form,setForm]=useState(blank);
  const [saving,setSaving]=useState(false);
  const [editingId,setEditingId]=useState(null);
  const [scanOpen,setScanOpen]=useState(false);
  const [scanMessage,setScanMessage]=useState('');
  const [restockItem,setRestockItem]=useState(null);
  const [restockAmount,setRestockAmount]=useState('');
  const [restocking,setRestocking]=useState(false);
  const [purchaseForm,setPurchaseForm]=useState({inventory_item_id:'',purchase_date:new Date().toISOString().slice(0,10),quantity:'',total_cost:'',vendor:'',notes:''});
  const [purchaseSaving,setPurchaseSaving]=useState(false);
  const [showPurchaseHistory,setShowPurchaseHistory]=useState(false);
  const [adjustmentForm,setAdjustmentForm]=useState({inventory_item_id:'',adjustment_type:'remove',quantity:'',reason:'damaged',notes:''});
  const [adjustmentSaving,setAdjustmentSaving]=useState(false);
  const [showAdjustmentHistory,setShowAdjustmentHistory]=useState(false);
  const videoRef=useRef(null);
  const scanControlsRef=useRef(null);
  const update=(key,value)=>setForm(current=>({...current,[key]:value}));
  const handleBarcode=async code=>{
    const clean=String(code||'').trim();
    if(!clean) return;
    const existing=items.find(item=>String(item.barcode||'')===clean);
    if(existing){
      setRestockItem(existing);
      setRestockAmount('');
      setScanMessage('');
      setEditingId(null);
      setForm({name:existing.name||'',description:existing.description||'',purchase_cost:String(existing.purchase_cost??0),selling_price:String(existing.selling_price??0),quantity_on_hand:String(existing.quantity_on_hand??0),reorder_level:String(existing.reorder_level??0),barcode:clean});
      return;
    }
    setForm(current=>({...current,barcode:clean}));
    setScanMessage('Barcode scanned. Looking up product information…');
    try{
      let product=null;
      // Try the existing UPC database first, then two open product catalogs.
      try{
        const response=await fetch('https://api.upcitemdb.com/prod/trial/lookup?upc='+encodeURIComponent(clean),{headers:{Accept:'application/json'}});
        if(response.ok){
          const result=await response.json();
          const match=result?.items?.[0];
          if(match) product={name:match.title,brand:match.brand,description:match.description};
        }
      }catch(error){}
      if(!product){
        try{
          const response=await fetch('https://world.openproductsfacts.org/api/v2/product/'+encodeURIComponent(clean)+'.json?fields=product_name,brands,generic_name,quantity');
          if(response.ok){
            const result=await response.json();
            const match=result?.product;
            if(result?.status===1&&match) product={name:match.product_name,brand:match.brands,description:[match.generic_name,match.quantity].filter(Boolean).join(' · ')};
          }
        }catch(error){}
      }
      if(!product){
        try{
          const response=await fetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(clean)+'.json?fields=product_name,brands, generic_name,quantity');
          if(response.ok){
            const result=await response.json();
            const match=result?.product;
            if(result?.status===1&&match) product={name:match.product_name,brand:match.brands,description:[match.generic_name,match.quantity].filter(Boolean).join(' · ')};
          }
        }catch(error){}
      }
      if(product&&(product.name||product.brand||product.description)){
        setForm(current=>({...current,barcode:clean,name:current.name||product.name||'',description:current.description||[product.brand,product.description].filter(Boolean).join(' — ')}));
        setScanMessage('Product information found. Check the details, then enter your cost, customer price, and quantity.');
      }else{
        setScanMessage('Barcode saved, but no product listing was found in the available catalogs. You can enter the name and description yourself.');
      }
    }catch(error){
      setScanMessage('Barcode scanned and saved. Product lookup was unavailable, so you can enter the product details manually.');
    }
  };
  useEffect(()=>{
    if(!scanOpen) return;
    let cancelled=false;
    const start=async()=>{
      try{
        const ZX=window.ZXingBrowser;
        if(!ZX?.BrowserMultiFormatReader) throw new Error('Scanner library unavailable');
        const reader=new ZX.BrowserMultiFormatReader();
        const controls=await reader.decodeFromVideoDevice(undefined,videoRef.current,(result,error,activeControls)=>{
          if(result&&!cancelled){
            cancelled=true;
            activeControls?.stop();
            setScanOpen(false);
            handleBarcode(result.getText());
          }
        });
        if(cancelled) controls?.stop();
        else scanControlsRef.current=controls;
      }catch(error){
        if(!cancelled) setScanMessage('Camera could not start. Allow camera access in Safari and try again, or enter the barcode manually.');
      }
    };
    start();
    return ()=>{
      cancelled=true;
      scanControlsRef.current?.stop();
      scanControlsRef.current=null;
    };
  },[scanOpen]);
  const submit=async event=>{
    event.preventDefault();
    if(!form.name.trim()) return;
    setSaving(true);
    const ok=await onSave({...form,id:editingId,purchase_cost:Number(form.purchase_cost||0),selling_price:Number(form.selling_price||0),quantity_on_hand:Number(form.quantity_on_hand||0),reorder_level:Number(form.reorder_level||0)});
    setSaving(false);
    if(ok){setForm(blank);setEditingId(null);setScanMessage('');}
  };
  const submitPurchase=async event=>{
    event.preventDefault();
    setPurchaseSaving(true);
    const ok=await onRecordPurchase(purchaseForm);
    setPurchaseSaving(false);
    if(ok) setPurchaseForm(current=>({...current,quantity:'',total_cost:'',vendor:'',notes:''}));
  };
  const submitAdjustment=async event=>{
    event.preventDefault();
    setAdjustmentSaving(true);
    const ok=await onRecordAdjustment(adjustmentForm);
    setAdjustmentSaving(false);
    if(ok) setAdjustmentForm(current=>({...current,quantity:'',notes:''}));
  };
  const edit=item=>{
    setEditingId(item.id);
    setForm({name:item.name||'',description:item.description||'',purchase_cost:String(item.purchase_cost??0),selling_price:String(item.selling_price??0),quantity_on_hand:String(item.quantity_on_hand??0),reorder_level:String(item.reorder_level??0),barcode:item.barcode||''});
    window.scrollTo({top:0,behavior:'smooth'});
  };
  const restock=async()=>{
    const amount=Number(restockAmount);
    if(!restockItem||!Number.isFinite(amount)||amount<=0) return;
    setRestocking(true);
    const ok=await onSave({...restockItem,quantity_on_hand:Number(restockItem.quantity_on_hand||0)+amount});
    setRestocking(false);
    if(ok){setRestockItem(null);setRestockAmount('');setForm(blank);setScanMessage('Stock updated successfully.');}
  };
  const money=value=>'$'+Number(value||0).toFixed(2);
  const activeItems=items.filter(item=>item.active!==false);
  const inventoryValue=activeItems.reduce((sum,item)=>sum+Number(item.purchase_cost||0)*Number(item.quantity_on_hand||0),0);
  const [activeSection,setActiveSection]=useState('products');
  const [selectedProduct,setSelectedProduct]=useState(null);
  const [showProductForm,setShowProductForm]=useState(false);
  const [supplierEdit,setSupplierEdit]=useState(null);
  const [supplierSaving,setSupplierSaving]=useState(false);
  const [supplierError,setSupplierError]=useState('');
  useEffect(()=>{setSupplierEdit(null);setSupplierError('');},[selectedProduct?.id]);
  const saveSupplierPricing=async e=>{
    e.preventDefault();if(!selectedProduct||!supplierEdit||supplierSaving)return;
    if(!supplierPricingInfo(supplierEdit).valid){setSupplierError('Enter valid non-negative prices and markup.');return;}
    setSupplierSaving(true);setSupplierError('');
    try{
      const saved=await onUpdateInventoryPricing(selectedProduct.id,supplierPricingPayload(supplierEdit));
      if(!saved)throw new Error('Could not save pricing. Check that the pricing database update has been run.');
      setSelectedProduct(saved);setSupplierEdit(null);
    }catch(error){setSupplierError(error.message||'Could not save pricing.');}
    finally{setSupplierSaving(false);}
  };
  const directPurchases=materials.filter(entry=>!entry.inventory_item_id&&entry.notes==='Purchased for job');
  const materialCost=entry=>Number(entry.unit_cost||0)*Number(entry.quantity||0);
  const materialProfit=entry=>Number(entry.customer_charge||0)-materialCost(entry);
  const productId=entry=>entry.inventory_item_id||entry.direct_purchase_item_id;
  const selectedMaterials=selectedProduct?materials.filter(entry=>productId(entry)===selectedProduct.id):[];
  const selectedSales=selectedMaterials.reduce((sum,entry)=>sum+Number(entry.customer_charge||0),0);
  const selectedCost=selectedMaterials.reduce((sum,entry)=>sum+materialCost(entry),0);
  const materialEvent=entry=>{
    const direct=!entry.inventory_item_id;
    return {id:'material-'+entry.id,date:entry.created_at,type:direct?'Purchased & used':'Job use',title:direct?'Purchased & used (no stock change)':'Used on a work card',item:items.find(i=>i.id===productId(entry))?.name||entry.item_name,detail:(Number(entry.quantity)||0)+(direct?' purchased & used · Stock change 0':' used')+' · '+(jobs.find(job=>job.id===entry.booking_id)?.customer||'Work card'),amount:money(entry.customer_charge),cost:money(materialCost(entry)),profit:money(materialProfit(entry)),isMaterial:true};
  };
  const activity=[
    ...purchases.map(entry=>({id:'purchase-'+entry.id,date:entry.created_at||entry.purchase_date,type:'Purchase',item:entry.item_name,detail:(Number(entry.quantity)||0)+' added · '+(entry.vendor||'Vendor not entered'),amount:money(entry.total_cost)})),
    ...adjustments.map(entry=>({id:'adjustment-'+entry.id,date:entry.created_at,type:'Adjustment',item:entry.item_name,detail:(entry.adjustment_type==='add'?'+':'−')+Number(entry.quantity||0)+' · '+String(entry.reason||'other').replaceAll('_',' ')+(entry.notes?' · '+entry.notes:''),amount:''})),
    ...materials.filter(entry=>productId(entry)||(!entry.inventory_item_id&&entry.notes==='Purchased for job')).map(materialEvent)
  ].sort((a,b)=>new Date(b.date||0)-new Date(a.date||0));
  return <>
    <PageHeading eyebrow="PRODUCTS & STOCK" title="Inventory" desc="Your products, stock levels, and inventory history in one place."/>
    <div className="payment-summary-grid inventory-summary">
      <div className="payment-summary-card"><span>Active products</span><strong>{activeItems.length}</strong><small>Available to use or sell</small></div>
      <div className="payment-summary-card"><span>Stock on hand</span><strong>{activeItems.reduce((sum,item)=>sum+Number(item.quantity_on_hand||0),0).toLocaleString('en-US',{maximumFractionDigits:2})}</strong><small>Total units across products</small></div>
      <div className="payment-summary-card"><span>Inventory at cost</span><strong>{money(inventoryValue)}</strong><small>Current stock value</small></div>
    </div>
    <div className="inventory-tabs" role="tablist" aria-label="Inventory sections">
      {[['products','Products'],['purchases','Purchases'],['adjustments','Adjustments'],['activity','Activity history']].map(([key,label])=><button type="button" role="tab" aria-selected={activeSection===key&&!selectedProduct} className={activeSection===key&&!selectedProduct?'active':''} key={key} onClick={()=>{setActiveSection(key);setSelectedProduct(null);setShowProductForm(false);}}>{label}{key==='activity'&&<span>{activity.length}</span>}</button>)}
    </div>
    {selectedProduct ? <section className="inventory-detail">
      <button type="button" className="inventory-back" onClick={()=>setSelectedProduct(null)}>‹ Back to products</button>
      <div className="inventory-detail-heading">
        <div><div className="eyebrow">PRODUCT DETAILS</div><h2>{selectedProduct.name}</h2><p>{selectedProduct.description||'No description added.'}</p></div>
        <button type="button" className="secondary" onClick={()=>{setSelectedProduct(null);edit(selectedProduct);setShowProductForm(true);setActiveSection('products');}}>Edit product</button>
      </div>
      <div className="payment-summary-grid">
        <div className="payment-summary-card"><span>On hand</span><strong>{Number(selectedProduct.quantity_on_hand||0).toLocaleString('en-US',{maximumFractionDigits:2})}</strong><small>{Number(selectedProduct.reorder_level||0)>0&&Number(selectedProduct.quantity_on_hand||0)<=Number(selectedProduct.reorder_level||0)?'Low-stock reminder reached':'Current quantity'}</small></div>
        <div className="payment-summary-card"><span>Purchase cost</span><strong>{money(selectedProduct.purchase_cost)}</strong><small>Average cost per unit</small></div>
        <div className="payment-summary-card"><span>Customer price</span><strong>{money(selectedProduct.selling_price)}</strong><small>Margin {money(Number(selectedProduct.selling_price||0)-Number(selectedProduct.purchase_cost||0))} per unit</small></div>
      </div>
      {supplierEdit?<form className="panel" onSubmit={saveSupplierPricing}><SupplierPricingFields item={selectedProduct} pricing={supplierEdit} onChange={(key,value)=>setSupplierEdit(current=>changeSupplierPricing(current,key,value))} disabled={supplierSaving}/>{supplierError&&<p role="alert" className="form-error">{supplierError}</p>}<div className="modal-actions"><button type="button" className="secondary" disabled={supplierSaving} onClick={()=>{setSupplierEdit(null);setSupplierError('');}}>Cancel</button><button type="submit" className="primary" disabled={supplierSaving}>{supplierSaving?'Saving…':'Save pricing'}</button></div></form>:<div className="panel" style={{marginTop:12}}><strong>Estimated supplier pricing</strong>{(selectedProduct.supplier_unit_cost!=null||selectedProduct.supplier_shipping_per_unit!=null)&&<><p>Product: ${money(selectedProduct.supplier_unit_cost||0)} · Shipping, tax & fees: ${money(selectedProduct.supplier_shipping_per_unit||0)}</p><p><strong>Estimated landed cost: ${money(Number(selectedProduct.supplier_unit_cost||0)+Number(selectedProduct.supplier_shipping_per_unit||0))}</strong> per unit</p></>}<p className="payment-help">{selectedProduct.supplier_auto_price===false?'Manual pricing':('Automatic pricing · '+Number(selectedProduct.supplier_markup_percent??20)+'% markup')}</p><button type="button" className="secondary" onClick={()=>{setSupplierEdit(supplierPricingFrom(selectedProduct));setSupplierError('');}}>Edit supplier pricing</button></div>}
      {selectedProduct.barcode&&<p className="inventory-barcode">Barcode: {selectedProduct.barcode}</p>}
      <div className="section-head"><div><h2>Actual job financials</h2><p>All recorded work card materials for this product, including purchases used immediately.</p></div></div><div className="payment-summary-grid"><div className="payment-summary-card"><span>Product charges</span><strong>{money(selectedSales)}</strong><small>Recorded customer charges</small></div><div className="payment-summary-card"><span>Material cost (COGS)</span><strong>{money(selectedCost)}</strong><small>Actual recorded cost of units used</small></div><div className="payment-summary-card"><span>Net product contribution</span><strong>{money(selectedSales-selectedCost)}</strong><small>Charges less material cost, before other costs</small></div></div><div className="section-head"><div><h2>Product history</h2><p>Stock purchases, direct job purchases, job usage and adjustments.</p></div></div>
      {(()=>{
        const productEvents=[
          ...purchases.filter(entry=>entry.inventory_item_id===selectedProduct.id).map(entry=>({id:'p'+entry.id,date:entry.created_at||entry.purchase_date,title:'Purchase recorded',detail:(Number(entry.quantity)||0)+' added · '+(entry.vendor||'Vendor not entered'),amount:money(entry.total_cost)})),
          ...adjustments.filter(entry=>entry.inventory_item_id===selectedProduct.id).map(entry=>({id:'a'+entry.id,date:entry.created_at,title:entry.adjustment_type==='add'?'Stock added':'Stock removed',detail:Number(entry.quantity||0)+' · '+String(entry.reason||'other').replaceAll('_',' ')+(entry.notes?' · '+entry.notes:''),amount:''})),
          ...selectedMaterials.map(materialEvent)
        ].sort((a,b)=>new Date(b.date||0)-new Date(a.date||0));
        return productEvents.length?<div className="payment-list">{productEvents.map(entry=><div className="payment-row" key={entry.id}><span className="payment-row-main"><strong>{entry.title}</strong><small>{entry.date?new Date(entry.date).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'Date not available'} · {entry.detail}</small></span>{entry.amount&&<span className="payment-row-balance"><strong>{entry.isMaterial?'Charge ':''}{entry.amount}</strong>{entry.isMaterial&&<><small>Cost {entry.cost}</small><small>Net {entry.profit}</small></>}</span>}</div>)}</div>:<div className="empty">No history recorded for this product yet.</div>;
      })()}
      <div className="section-head"><div><h2>Work cards using this product</h2><p>Jobs where this product was added as a material.</p></div></div>
      {selectedMaterials.length?<div className="payment-list">{selectedMaterials.map(entry=>{const job=jobs.find(item=>item.id===entry.booking_id);return <div className="payment-row" key={entry.id}><span className="payment-row-main"><strong>{job?job.customer:'Work card'}</strong><small>{job?job.service:'Booking details unavailable'} · {job?.rawDate||entry.created_at?.slice(0,10)||'Date not available'}</small></span><span className="payment-row-balance"><strong>{Number(entry.quantity||0)} used</strong><small>{entry.direct_purchase_item_id?'Purchased & used · No stock change':'From inventory'}</small><small>Charge {money(entry.customer_charge)} · Cost {money(materialCost(entry))}</small></span></div>;})}</div>:<div className="empty">This product has not been added to a work card yet.</div>}
    </section> : activeSection==='products' ? <>
      <div className="inventory-toolbar"><div><h2>Products</h2><p>Tap any product to see its details and history.</p></div><div><button type="button" className="secondary" onClick={()=>{setShowProductForm(value=>!value);setEditingId(null);setForm(blank);}}>{showProductForm?'Close form':<><Plus size={16}/> Add product</>}</button></div></div>
      {showProductForm&&<form className="panel expense-form inventory-form" onSubmit={submit}>
        <div className="panel-title"><div><h3>{editingId?'Update inventory item':'Add an inventory item'}</h3><p>Scan a barcode or enter the product details.</p></div></div>
        <button type="button" className="secondary" onClick={()=>{setScanMessage('');setScanOpen(true);}}><ScanLine size={17}/> Scan product barcode</button>
        {scanOpen&&<div className="inventory-scanner"><p>Point your back camera at the product barcode.</p><video ref={videoRef} autoPlay muted playsInline/><button type="button" className="secondary" onClick={()=>setScanOpen(false)}>Close scanner</button></div>}
        {scanMessage&&<p className="form-hint" role="status">{scanMessage}</p>}
        {restockItem&&<div className="panel inventory-restock"><div className="panel-title"><div><h3>Restock {restockItem.name}</h3><p>Barcode already in your inventory.</p></div></div><p><strong>Current stock:</strong> {Number(restockItem.quantity_on_hand||0)}</p><label>How many are you adding?<input type="number" min="0.01" step="0.01" value={restockAmount} onChange={event=>setRestockAmount(event.target.value)} placeholder="Enter quantity to add"/></label><p><strong>New total:</strong> {Number(restockItem.quantity_on_hand||0)+Math.max(0,Number(restockAmount)||0)}</p><div className="modal-actions"><button type="button" className="primary" disabled={restocking||!restockAmount||!Number.isFinite(Number(restockAmount))||Number(restockAmount)<=0} onClick={restock}>{restocking?'Updating stock…':'Add to stock'}</button><button type="button" className="secondary" onClick={()=>{setRestockItem(null);setRestockAmount('');setEditingId(restockItem.id);}}>Edit product details</button><button type="button" className="secondary" onClick={()=>{setRestockItem(null);setRestockAmount('');}}>Cancel</button></div></div>}
        <label>Product name<input required value={form.name} onChange={event=>update('name',event.target.value)} placeholder="Example: 16×25 furnace filter"/></label>
        <label>Description (optional)<input value={form.description} onChange={event=>update('description',event.target.value)} placeholder="Size, brand, notes, etc."/></label>
        <label>Barcode (optional)<input value={form.barcode} onChange={event=>update('barcode',event.target.value)} placeholder="Scanned or enter barcode"/></label>
        <div className="form-grid"><label>What it costs you ($)<input type="number" min="0" step="0.01" value={form.purchase_cost} onChange={event=>update('purchase_cost',event.target.value)} placeholder="0.00"/></label><label>Customer price ($)<input type="number" min="0" step="0.01" value={form.selling_price} onChange={event=>update('selling_price',event.target.value)} placeholder="0.00"/></label><label>Quantity on hand<input type="number" min="0" step="0.01" required value={form.quantity_on_hand} onChange={event=>update('quantity_on_hand',event.target.value)} placeholder="0"/></label><label>Low-stock reminder at<input type="number" min="0" step="0.01" value={form.reorder_level} onChange={event=>update('reorder_level',event.target.value)} placeholder="0 = no reminder"/></label></div>
        <div className="price-preview"><span>Estimated margin per item</span><strong>{money(Number(form.selling_price||0)-Number(form.purchase_cost||0))}</strong><small>Customer price minus purchase cost. This is not counted as a tip.</small></div>
        <div className="modal-actions"><button className="primary" type="submit" disabled={saving}>{saving?'Saving…':editingId?'Save changes':<><Plus size={16}/> Add item</>}</button>{editingId&&<button className="secondary" type="button" onClick={()=>{setForm(blank);setEditingId(null);setScanMessage('');}}>Cancel</button>}</div>
      </form>}
      {loading?<div className="empty">Loading inventory…</div>:activeItems.length?<div className="inventory-product-list">{activeItems.map(item=>{const low=Number(item.reorder_level||0)>0&&Number(item.quantity_on_hand||0)<=Number(item.reorder_level||0);return <button type="button" className="inventory-product-card" key={item.id} onClick={()=>{setSelectedProduct(item);setShowProductForm(false);}}><span className="inventory-product-icon"><Package size={21}/></span><span className="inventory-product-info"><strong>{item.name}</strong><small>{item.description||'No description'}</small><small>Cost {money(item.purchase_cost)} · Price {money(item.selling_price)}</small></span><span className="inventory-product-stock"><strong>{Number(item.quantity_on_hand||0).toLocaleString('en-US',{maximumFractionDigits:2})}</strong><small>{low?'Low stock':'On hand'}</small></span><ChevronRight size={18}/></button>;})}</div>:<div className="empty"><Package size={24}/><strong>No inventory items yet</strong><span>Add filters, power strips, supplies, or anything you plan to keep on hand.</span></div>}
    </> : activeSection==='purchases' ? <>
      <PageHeading eyebrow="INVENTORY" title="Purchases" desc="Record stock purchases and view direct purchases used on jobs."/>
      <form className="panel expense-form inventory-form" onSubmit={submitPurchase}>
        <div className="panel-title"><div><h3>Record an inventory purchase</h3><p>Stock and average purchase cost update automatically.</p></div></div>
        <label>Inventory item<select required value={purchaseForm.inventory_item_id} onChange={event=>setPurchaseForm(current=>({...current,inventory_item_id:event.target.value}))}><option value="">Choose an item</option>{activeItems.map(item=><option key={item.id} value={item.id}>{item.name} · {Number(item.quantity_on_hand||0)} on hand</option>)}</select></label>
        <div className="form-grid"><label>Purchase date<input type="date" required value={purchaseForm.purchase_date} onChange={event=>setPurchaseForm(current=>({...current,purchase_date:event.target.value}))}/></label><label>Quantity purchased<input type="number" min="0.01" step="0.01" required value={purchaseForm.quantity} onChange={event=>setPurchaseForm(current=>({...current,quantity:event.target.value}))} placeholder="How many?"/></label><label>Total amount paid ($)<input type="number" min="0" step="0.01" required value={purchaseForm.total_cost} onChange={event=>setPurchaseForm(current=>({...current,total_cost:event.target.value}))} placeholder="Total receipt cost"/></label><label>Store / vendor (optional)<input value={purchaseForm.vendor} onChange={event=>setPurchaseForm(current=>({...current,vendor:event.target.value}))} placeholder="Example: Home Depot"/></label></div>
        <label>Notes (optional)<textarea rows="2" value={purchaseForm.notes} onChange={event=>setPurchaseForm(current=>({...current,notes:event.target.value}))} placeholder="Receipt details, sale price, etc."/></label>
        {purchaseForm.quantity!==''&&purchaseForm.total_cost!==''&&Number(purchaseForm.quantity)>0&&<div className="price-preview"><span>Cost per item for this purchase</span><strong>{money(Number(purchaseForm.total_cost)/Number(purchaseForm.quantity))}</strong><small>Average cost recalculates using existing stock and this purchase.</small></div>}
        <button className="primary" type="submit" disabled={purchaseSaving||!activeItems.length}>{purchaseSaving?'Saving purchase…':'Save purchase & update stock'}</button>
      </form>
      <div className="section-head"><div><h2>Stock purchase history</h2><p>Every recorded restock, including its date and actual cost.</p></div><span>{purchases.length} entries</span></div>
      {loadingPurchases?<div className="empty">Loading purchase history…</div>:purchases.length?<div className="payment-list">{purchases.map(purchase=><button type="button" className="payment-row" key={purchase.id} onClick={()=>{const item=items.find(entry=>entry.id===purchase.inventory_item_id);if(item){setSelectedProduct(item);setActiveSection('products');}}}><span className="payment-row-main"><strong>{purchase.item_name}</strong><small>{new Date(String(purchase.purchase_date)+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})} · Qty {Number(purchase.quantity).toLocaleString('en-US',{maximumFractionDigits:2})} · Unit cost {money(purchase.unit_cost)}</small><small>{purchase.vendor||'Vendor not entered'}{purchase.notes?' · '+purchase.notes:''}</small></span><span className="payment-row-balance"><strong>{money(purchase.total_cost)}</strong><small>Total paid</small></span><ChevronRight size={17}/></button>)}</div>:<div className="empty">No purchases recorded yet. Your next restock will appear here.</div>}<div className="section-head"><div><h2>Purchased &amp; used for jobs</h2><p>Already recorded in job materials and COGS. No stock added.</p></div><span>{directPurchases.length} entries</span></div>{loadingMaterials?<div className="empty">Loading job purchases…</div>:directPurchases.length?<div className="payment-list">{directPurchases.map(entry=>{const item=items.find(i=>i.id===entry.direct_purchase_item_id);return <div className="payment-row" key={'direct-'+entry.id}><span className="payment-row-main"><strong>{item?.name||entry.item_name}</strong><small>{entry.created_at?.slice(0,10)||'Date not available'} · Qty {Number(entry.quantity)} · {jobs.find(j=>j.id===entry.booking_id)?.service||'Work card'}</small>{item&&<button type="button" className="text-button" onClick={()=>{setSelectedProduct(item);setActiveSection('products');}}>View product</button>}</span><span className="payment-row-balance"><strong>Cost {money(materialCost(entry))}</strong><small>Charge {money(entry.customer_charge)}</small><small>Net {money(materialProfit(entry))}</small></span></div>;})}</div>:<div className="empty">No direct job purchases recorded yet.</div>}
    </> : activeSection==='adjustments' ? <>
      <PageHeading eyebrow="INVENTORY" title="Stock adjustments" desc="Correct stock for damaged, missing, found, or personally used items."/>
      <form className="panel expense-form inventory-form" onSubmit={submitAdjustment}>
        <div className="panel-title"><div><h3>Adjust inventory</h3><p>Adjustments do not count as purchases, sales, income, or tips.</p></div></div>
        <label>Inventory item<select required value={adjustmentForm.inventory_item_id} onChange={event=>setAdjustmentForm(current=>({...current,inventory_item_id:event.target.value}))}><option value="">Choose an item</option>{activeItems.map(item=><option key={item.id} value={item.id}>{item.name} · {Number(item.quantity_on_hand||0)} on hand</option>)}</select></label>
        <div className="form-grid"><label>Adjustment<select required value={adjustmentForm.adjustment_type} onChange={event=>setAdjustmentForm(current=>({...current,adjustment_type:event.target.value}))}><option value="remove">Remove stock</option><option value="add">Add stock</option></select></label><label>Quantity<input type="number" min="0.01" step="0.01" required value={adjustmentForm.quantity} onChange={event=>setAdjustmentForm(current=>({...current,quantity:event.target.value}))} placeholder="Enter quantity"/></label><label>Reason<select required value={adjustmentForm.reason} onChange={event=>setAdjustmentForm(current=>({...current,reason:event.target.value}))}><option value="damaged">Damaged</option><option value="missing">Missing / lost</option><option value="personal_use">Personal use</option><option value="found">Found / returned stock</option><option value="correction">Inventory count correction</option><option value="other">Other</option></select></label></div>
        <label>Notes (optional)<textarea rows="2" value={adjustmentForm.notes} onChange={event=>setAdjustmentForm(current=>({...current,notes:event.target.value}))} placeholder="Add details about this adjustment"/></label>
        <button className="primary" type="submit" disabled={adjustmentSaving||!activeItems.length}>{adjustmentSaving?'Saving adjustment…':'Save inventory adjustment'}</button>
      </form>
      <div className="section-head"><div><h2>Adjustment history</h2><p>See why stock was added or removed.</p></div><span>{adjustments.length} entries</span></div>
      {loadingAdjustments?<div className="empty">Loading adjustment history…</div>:adjustments.length?<div className="payment-list">{adjustments.map(entry=><button type="button" className="payment-row" key={entry.id} onClick={()=>{const item=items.find(value=>value.id===entry.inventory_item_id);if(item){setSelectedProduct(item);setActiveSection('products');}}}><span className="payment-row-main"><strong>{entry.item_name} · {entry.adjustment_type==='add'?'Stock added':'Stock removed'}</strong><small>{new Date(entry.created_at).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})} · {Number(entry.quantity).toLocaleString('en-US',{maximumFractionDigits:2})} · {String(entry.reason||'other').replaceAll('_',' ')}{entry.notes?' · '+entry.notes:''}</small></span><span className="payment-row-balance"><strong>{entry.adjustment_type==='add'?'+':'−'}{Number(entry.quantity).toLocaleString('en-US',{maximumFractionDigits:2})}</strong><small>Stock change</small></span><ChevronRight size={17}/></button>)}</div>:<div className="empty">No inventory adjustments recorded yet.</div>}
    </> : <>
      <PageHeading eyebrow="INVENTORY" title="Activity history" desc="A chronological record of purchases, job usage, and stock adjustments."/>
      {loadingPurchases||loadingAdjustments||loadingMaterials?<div className="empty">Loading inventory activity…</div>:activity.length?<div className="payment-list">{activity.map(entry=><div className="payment-row" key={entry.id}><span className="payment-row-main"><strong>{entry.item} · {entry.type}</strong><small>{entry.date?new Date(entry.date).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'Date not available'} · {entry.detail}</small></span><span className="payment-row-balance">{entry.amount&&<strong>{entry.isMaterial?'Charge ':''}{entry.amount}</strong>}{entry.isMaterial&&<><small>Cost {entry.cost}</small><small>Net {entry.profit}</small></>}</span></div>)}</div>:<div className="empty"><Package size={24}/><strong>No inventory activity yet</strong><span>Purchases, job usage, and adjustments will appear here.</span></div>}
    </>}
  </>;
}

function SharedInvoice(){
  const [invoice,setInvoice]=useState(null);
  const [loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const token=new URLSearchParams(window.location.hash.slice(1)).get('invoice');
    if(!token){setFailed(true);setLoading(false);return;}
    let active=true;
    supabase.rpc('get_shared_invoice',{p_token:token}).then(({data,error})=>{
      if(!active)return;
      if(error||!data)setFailed(true);else setInvoice(data);
      setLoading(false);
    }).catch(()=>{if(active){setFailed(true);setLoading(false);}});
    return ()=>{active=false;};
  },[]);
  const money=n=>Number(n||0).toLocaleString('en-US',{style:'currency',currency:'USD'});
  const materials=invoice?.materials||[];
  const total=Number(invoice?.total||0);
  const paid=Math.min(total,Math.max(0,Number(invoice?.amount_paid||0)));
  const balance=Math.max(0,total-paid);
  return <div className="customer-page">
    <style>{'@media print { .invoice-print-button { display:none !important; } .customer-page { background:white !important; } }'}</style>
    <header className="customer-header"><div className="brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div></header>
    <main className="customer-content">
      <div className="customer-hero"><div className="eyebrow">DUSTY'S HANDY SERVICES</div><h1>Your invoice</h1></div>
      {loading?<p>Loading your invoice…</p>:failed?<p>This invoice link is unavailable. Please contact Dusty's Handy Services for an updated link.</p>:<section className="panel details-panel" style={{overflowWrap:'anywhere'}}>
        <h3>{balance===0?'Paid in full':paid>0?'Partially paid':'Balance due'}</h3>
        <p><b>Customer</b><span>{invoice.customer}</span></p>
        <p><b>Job address</b><span>{invoice.address}</span></p>
        <p><b>Service date</b><span>{invoice.booking_date}</span></p><hr/>
        <p><b>{invoice.service} · Service &amp; adjustments</b><span>{money(total-materials.reduce((sum,m)=>sum+Number(m.charge||0),0))}</span></p>
        {materials.map((m,i)=><p key={i}><span>{m.name} · Qty {m.quantity}</span><strong>{Number(m.charge||0)===0?'Included':money(m.charge)}</strong></p>)}
        <hr/><p><b>Job total</b><strong>{money(total)}</strong></p>
        <p><b>Payments received</b><span>{money(paid)}</span></p>
        <p><b>Remaining balance</b><strong>{money(balance)}</strong></p>
        <p style={{display:'block'}}>Thank you for supporting a local small business! 😊🛠️</p>
        <button className="secondary invoice-print-button" onClick={()=>window.print()}>Print / save invoice</button>
      </section>}
    </main>
  </div>;
}

function SharedAppointment(){
  const token=new URLSearchParams(window.location.hash.slice(1)).get('appointment');
  const [appointment,setAppointment]=useState(null);
  const [loading,setLoading]=useState(true);
  const [mode,setMode]=useState('');
  const [message,setMessage]=useState('');
  const [date,setDate]=useState('');
  const [time,setTime]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    supabase.rpc('get_shared_appointment',{p_token:token}).then(({data,error})=>{
      if(!active)return;
      if(error||!data)setFailed(true);else setAppointment(data);
      setLoading(false);
    }).catch(()=>{if(active){setFailed(true);setLoading(false);}});
    return ()=>{active=false;};
  },[token]);
  async function submit(event){
    event.preventDefault();
    if(busy)return;
    setBusy(true);setNotice('');
    try{
      const {data,error}=await supabase.rpc('submit_appointment_request',{p_token:token,p_request_type:mode,p_message:message.trim(),p_requested_date:mode==='reschedule'?date:null,p_requested_time:mode==='reschedule'?time:null});
      if(error||!data?.success)throw new Error(error?.message||'Could not send your request.');
      setNotice(mode==='message'?'Your message has been sent to Dusty.':'Your request has been sent to Dusty. Your appointment remains unchanged until Dusty confirms a change.');
      setMode('');setMessage('');setDate('');setTime('');
    }catch(error){setNotice(error.message||'Please try again.');}finally{setBusy(false);}
  }
  const choose=next=>{setMode(next);setNotice('');setMessage('');setDate('');setTime('');};
  return <div className="customer-page">
    <header className="customer-header"><div className="brand"><div className="brand-mark"><Hammer size={22}/></div><div><strong>Dusty's</strong><span>HANDY SERVICES</span></div></div></header>
    <main className="customer-content"><div className="customer-hero"><div className="eyebrow">DUSTY'S HANDY SERVICES</div><h1>Manage your appointment</h1><p>Keep this link handy to review your current booking.</p></div>
    {loading?<div className="customer-success">Loading your appointment…</div>:failed?<div className="customer-success"><h2>Appointment link unavailable</h2><p>Please contact Dusty for assistance.</p></div>:<div className="customer-success">
      <h2>{appointment.can_request_changes?'Your appointment is confirmed': 'Appointment details'}</h2>
      <section className="proposal-review"><p><strong>Customer:</strong> {appointment.customer}</p><p><strong>Service:</strong> {appointment.service}</p><p><strong>Status:</strong> {appointment.status}</p><p><strong>Date:</strong> {formatBookingDate(appointment.date)}</p><p><strong>Time:</strong> {formatBookingTime(appointment.time)}</p><p><strong>Address:</strong> {appointment.address}</p><p><strong>Estimated duration:</strong> {appointment.duration==='quote'?'Quote required':appointment.duration+' hours'}</p><p><strong>Job price:</strong> {Number(appointment.price||0).toLocaleString('en-US',{style:'currency',currency:'USD'})}</p></section>
      {notice&&<p className="customer-disclaimer" role="status">{notice}</p>}
      {appointment.can_request_changes&&(!mode?<><div className="modal-actions" style={{flexDirection:'column'}}><button className="primary" onClick={()=>choose('reschedule')}>Request a different date or time</button><button className="secondary" onClick={()=>choose('message')}>Send Dusty a message</button><button className="secondary" onClick={()=>choose('cancellation')}>Request cancellation</button></div><p className="customer-disclaimer">Requests do not change your confirmed appointment until Dusty approves them.</p></>:<form className="customer-form" onSubmit={submit}><h3>{mode==='reschedule'?'Request a new appointment time':mode==='cancellation'?'Request cancellation':'Send Dusty a message'}</h3>{mode==='reschedule'&&<><label>Preferred date<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label><label>Preferred time<select required value={time} onChange={e=>setTime(e.target.value)}><option value="">Choose a time</option>{Array.from({length:41},(_,i)=>{const minutes=540+i*15;const t=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');return <option key={t} value={t}>{formatBookingTime(t)}</option>;})}</select></label></>}<label>{mode==='cancellation'?'Reason for cancellation':'Your message'}<textarea required maxLength={3000} rows={4} value={message} onChange={e=>setMessage(e.target.value)}/></label><p className="customer-disclaimer">Your appointment remains unchanged until Dusty confirms a change.</p><div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>choose('')}>Back</button><button type="submit" className="primary" disabled={busy}>{busy?'Sending…':'Send request'}</button></div></form>)}
    </div>}<footer className="customer-footer">Dusty's Handy Services · Festus, Missouri and surrounding areas</footer></main>
  </div>;
}

const isRecoveryLink = window.location.hash.includes('type=recovery') || new URLSearchParams(window.location.search).get('type') === 'recovery' || new URLSearchParams(window.location.search).has('code');
const isProposalLink = new URLSearchParams(window.location.search).has('proposal');
createRoot(document.getElementById('root')).render(window.location.hash.startsWith('#appointment=') ? <SharedAppointment/> : window.location.hash.startsWith('#invoice=') ? <SharedInvoice/> : isRecoveryLink ? <PasswordRecovery/> : isProposalLink ? <CustomerProposal/> : new URLSearchParams(window.location.search).has('account') ? <CustomerAccount/> : window.location.search.includes('book') ? <CustomerBooking/> : <AuthGate/>);
