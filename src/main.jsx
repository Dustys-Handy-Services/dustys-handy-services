import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CalendarDays, ClipboardList, LayoutDashboard, Wrench, Plus, Clock3, MapPin, Check, X, Menu, ArrowUpRight, Phone, Mail, ChevronRight, CircleDollarSign, Settings, Hammer, CalendarCheck, Users, Route, MessageSquare, Package } from 'lucide-react';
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


function renderNotesWithLinks(notes) {
  const parts = String(notes || '').split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, index) => /^https?:\/\//i.test(part)
    ? <a key={index} href={part} target="_blank" rel="noreferrer">{part}</a>
    : part);
}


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
  const [proposalJob, setProposalJob] = useState(null);
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [bookingFilter, setBookingFilter] = useState('All');
  const [expenses, setExpenses] = useState([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [tips, setTips] = useState([]);
  const [loadingTips, setLoadingTips] = useState(true);
  const [payments, setPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(true);
  const [bookingMessages, setBookingMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [loadingInventory, setLoadingInventory] = useState(true);

  useEffect(() => {
    let active = true;
    const loadBookings = async () => {
      const [{ data, error }, { data: proposals }] = await Promise.all([
        supabase.from('bookings').select('*').order('created_at', { ascending: false }),
        supabase.from('booking_proposals').select('*').order('created_at', { ascending: false })
      ]);
      if (!active) return;
      if (error) {
        setNotice('We could not load bookings. Please refresh and try again.');
      } else {
        const latestProposals = new Map();
        (proposals || []).forEach(proposal => {
          if (!latestProposals.has(proposal.booking_id)) latestProposals.set(proposal.booking_id, proposal);
        });
        const mapped = await Promise.all((data || []).map(async row => {
          const job = mapDatabaseBooking(row);
          const proposal = latestProposals.get(row.id);
          if (proposal) {
            job.proposalStatus = proposal.status;
            job.proposalResponse = proposal.response;
          }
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
    async function loadBookingMessages() {
      const { data, error } = await supabase.from('booking_messages').select('*').order('created_at', { ascending: true });
      if (!active) return;
      if (error) setNotice('We could not load customer messages. Please refresh and try again.');
      else setBookingMessages(data || []);
      setLoadingMessages(false);
    }
    loadBookingMessages();
    return () => { active = false; };
  }, []);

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

  async function saveInventoryItem(item) {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setNotice('Please sign in again before saving inventory.'); return false; }
    const payload = { owner_id:user.id, name:String(item.name || '').trim(), description:String(item.description || '').trim() || null, purchase_cost:Number(item.purchase_cost || 0), selling_price:Number(item.selling_price || 0), quantity_on_hand:Number(item.quantity_on_hand || 0), reorder_level:Number(item.reorder_level || 0), updated_at:new Date().toISOString() };
    if (!payload.name || [payload.purchase_cost,payload.selling_price,payload.quantity_on_hand,payload.reorder_level].some(value => !Number.isFinite(value) || value < 0)) { setNotice('Enter an item name and valid non-negative amounts.'); return false; }
    const query = item.id ? supabase.from('inventory_items').update(payload).eq('id',item.id).select().single() : supabase.from('inventory_items').insert(payload).select().single();
    const { data, error } = await query;
    if (error) { setNotice('We could not save that inventory item. Please try again.'); return false; }
    setInventoryItems(current => item.id ? current.map(entry => entry.id === data.id ? data : entry).sort((a,b) => a.name.localeCompare(b.name)) : [...current,data].sort((a,b) => a.name.localeCompare(b.name)));
    setNotice(item.id ? 'Inventory item updated.' : 'Inventory item added.'); setTimeout(() => setNotice(''),2600); return true;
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
    if (updateError) setNotice('Your reply was sent, but the original message status could not be updated.');
    setBookingMessages(current => [...current.map(item => item.id === original.id ? { ...item, status: 'replied' } : item), data].sort((a,b) => String(a.created_at).localeCompare(String(b.created_at))));
    if (!updateError) setNotice('Reply saved to the conversation.');
    setTimeout(() => setNotice(''), 3000);
    return true;
  }

  async function saveExpense(expense) {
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
    if (!window.confirm('Delete this expense?')) return;
    const expense = expenses.find(item => item.id === id);
    const { error } = await supabase.from('business_expenses').delete().eq('id', id);
    if (error) { setNotice('We could not delete that expense. Please try again.'); return; }
    if (expense?.receipt_path) await supabase.storage.from('booking-photos').remove([expense.receipt_path]);
    setExpenses(current => current.filter(item => item.id !== id));
    setNotice('Expense deleted.');
    setTimeout(() => setNotice(''), 2600);
  }

  const saveJobs = (next) => setJobs(next);
  const pending = jobs.filter(j => j.status === 'Needs approval').length;
  const today = jobs.filter(j => j.date === 'Today').length;

  const nav = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Business Overview', icon: CircleDollarSign },
    { name: 'Bookings', icon: CalendarDays },
    { name: 'Messages', icon: MessageSquare },
    { name: 'Calendar', icon: CalendarCheck },
    { name: 'Payments', icon: CircleDollarSign },
    { name: 'Mileage', icon: Route },
    { name: 'Expenses', icon: CircleDollarSign },
    { name: 'Inventory', icon: Package },
    { name: 'Tips', icon: CircleDollarSign },
    { name: 'Services', icon: Wrench },
    { name: 'Settings', icon: Settings }
  ];

  async function changeStatus(id, status) {
    const { error } = await supabase.from('bookings').update({ status }).eq('id', id);
    if (error) {
      setNotice('We could not update that booking. Please try again.');
      return false;
    }
    setJobs(current => current.map(j => j.id === id ? { ...j, status } : j));
    setNotice(status === 'Approved' ? 'Booking approved.' : status === 'Completed' ? 'Job marked as completed.' : 'Booking declined.');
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

  async function updateMileage(id, miles) {
    const job = jobs.find(item => item.id === id);
    if (!job) return false;
    const value = Math.max(0, Number(miles) || 0);
    const { error } = await supabase.from('bookings').update({ business_miles: value }).eq('id', id);
    if (error) { setNotice('We could not save those miles. Please try again.'); return false; }
    setJobs(current => current.map(item => item.id === id ? { ...item, businessMiles: value } : item));
    setNotice('Business mileage saved.');
    setTimeout(() => setNotice(''), 2600);
    return true;
  }

  async function completeBooking(id, message) {
    const job = jobs.find(item => item.id === id);
    const saved = await changeStatus(id, 'Completed');
    if (saved && job && job.phone) {
      const phone = String(job.phone).replace(/[^+\d]/g, '');
      window.location.href = 'sms:' + phone + '?&body=' + encodeURIComponent(message);
    } else if (saved) {
      setNotice('Job marked completed. No customer phone number is saved for texting.');
    }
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
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      setNotice('Please sign in again before sending a revised booking.');
      return;
    }
    const token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    const tokenBytes = new TextEncoder().encode(token);
    const hashBuffer = await crypto.subtle.digest('SHA-256', tokenBytes);
    const tokenHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    const { error } = await supabase.from('booking_proposals').insert({
      booking_id: job.id,
      owner_id: user.id,
      proposed_date: details.date,
      proposed_time: details.time,
      proposed_duration: details.duration,
      proposed_price: Number(details.price),
      proposed_notes: details.notes.trim() || null,
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    });
    if (error) {
      console.error('Booking proposal insert failed:', error);
      setNotice(`Proposal save failed: ${error.message || 'Unknown database error'}${error.code ? ` (code ${error.code})` : ''}`);
      return;
    }
    const { error: bookingError } = await supabase.from('bookings')
      .update({ status: 'Awaiting customer approval' }).eq('id', job.id);
    if (bookingError) {
      setNotice('The proposal was saved, but the booking status could not be updated. Please refresh.');
      return;
    }
    const approvalLink = `${window.location.origin}${window.location.pathname}?proposal=1&token=${encodeURIComponent(token)}`;
    const message = `Hi ${job.customer}, Dusty's Handy Services has proposed an update to your ${job.service} booking. Please review and accept or decline here: ${approvalLink}`;
    setJobs(current => current.map(item => item.id === job.id ? {
      ...item, status: 'Awaiting customer approval', proposalStatus: 'awaiting_customer', proposalResponse: null,
      rawDate: details.date, rawTime: details.time, date: formatBookingDate(details.date), time: formatBookingTime(details.time),
      duration: details.duration === 'quote' ? '' : Number(details.duration), price: Number(details.price), notes: details.notes
    } : item));
    setProposalJob(null);
    setNotice('Revised booking created. Messages will open with the approval link ready to send.');
    window.location.href = `sms:${String(job.phone || '').replace(/[^+\d]/g, '')}?&body=${encodeURIComponent(message)}`;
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
        {page === 'Dashboard' && <Dashboard jobs={jobs} pending={pending} today={today} loading={loadingBookings} onPage={setPage} onFilter={value => { setBookingFilter(value); setSelectedBookingId(null); setPage('Bookings'); }} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} onNew={() => setShowForm(true)} onStatus={changeStatus} onAdjust={applyAdjustment} onPropose={setProposalJob}/>}
        {page === 'Business Overview' && <BusinessOverview jobs={jobs} payments={payments} tips={tips} expenses={expenses} loading={loadingBookings || loadingPayments || loadingTips || loadingExpenses}/>}
        {page === 'Bookings' && <Bookings jobs={jobs} loading={loadingBookings} initialFilter={bookingFilter} selectedBookingId={selectedBookingId} onSelectBooking={setSelectedBookingId} onStatus={changeStatus} onPayment={updatePayment} onMileage={updateMileage} onSaveExpense={saveExpense} expenses={expenses} tips={tips} payments={payments} onSaveTip={saveTip} onComplete={completeBooking} onNew={() => setShowForm(true)} onAdjust={applyAdjustment} onPropose={setProposalJob}/>}
        {page === 'Messages' && <MessagesPage messages={bookingMessages} jobs={jobs} loading={loadingMessages} onReply={replyToBookingMessage} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Calendar' && <CalendarPage jobs={jobs} loading={loadingBookings} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Payments' && <PaymentsPage jobs={jobs} payments={payments} loading={loadingBookings} loadingPayments={loadingPayments} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Mileage' && <MileagePage jobs={jobs} loading={loadingBookings} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Expenses' && <ExpensesPage expenses={expenses} jobs={jobs} loading={loadingExpenses} onSave={saveExpense} onDelete={deleteExpense}/ >}
        {page === 'Inventory' && <InventoryPage items={inventoryItems} loading={loadingInventory} onSave={saveInventoryItem}/>}
         {page === 'Tips' && <TipsPage tips={tips} jobs={jobs} loading={loadingTips} onView={id => { setSelectedBookingId(id); setPage('Bookings'); }} />}
        {page === 'Services' && <Services/>}
        {page === 'Settings' && <SettingsPage/>}
      </div>
    </main>
    {showForm && <BookingModal onClose={() => setShowForm(false)} onSave={addBooking}/>}
    {proposalJob && <ProposalModal job={proposalJob} onClose={() => setProposalJob(null)} onSend={details => createProposal(proposalJob, details)}/>}
  </div>;
}

function MessagesPage({ messages, jobs, loading, onReply, onView }) {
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
    .filter(thread => thread.items.some(item => item.sender === 'customer'))
    .sort((a,b) => String(b.items[b.items.length - 1].created_at).localeCompare(String(a.items[a.items.length - 1].created_at)));
  const send = async item => {
    setSending(item.id);
    const ok = await onReply(item, drafts[item.id] || '');
    setSending('');
    if (ok) setDrafts(current => ({ ...current, [item.id]: '' }));
  };
  return <>
    <PageHeading eyebrow="CUSTOMER COMMUNICATION" title="Messages" desc="Review customer feedback and keep proposal conversations together."/>
    {loading ? <div className="empty">Loading customer messages…</div> : threadList.length ? <div className="payment-list">
      {threadList.map(thread => {
        const items = thread.items;
        const latestCustomerMessage = [...items].reverse().find(item => item.sender === 'customer');
        const job = jobs.find(entry => entry.id === latestCustomerMessage.booking_id);
        return <section className="panel" key={thread.key} style={{marginBottom:16}}>
          <div className="panel-title"><div><h3>{job ? job.customer : 'Customer conversation'}</h3><p>{job ? job.service + ' · ' + (job.rawDate || job.date) : 'Booking details unavailable'} · {formatStamp(items[0].created_at)}</p></div><span className="service-mode">{latestCustomerMessage.status === 'new' ? 'New' : latestCustomerMessage.status === 'replied' ? 'Replied' : 'Reviewed'}</span></div>
          {items.map(item => <div className="proposal-review" key={item.id}><p><strong>{item.sender === 'owner' ? 'You' : 'Customer'} · {formatStamp(item.created_at)}</strong></p>{item.reason && <p><strong>Reason:</strong> {item.reason}</p>}<p>{item.message}</p></div>)}
          <label>Reply to customer<textarea rows="3" maxLength="3000" value={drafts[latestCustomerMessage.id] || ''} onChange={event => setDrafts(current => ({ ...current, [latestCustomerMessage.id]: event.target.value }))} placeholder="Write a clear, helpful reply…"/></label>
          <div className="modal-actions"><button type="button" className="secondary" onClick={() => job && onView(job.id)} disabled={!job}>View booking</button><button type="button" className="primary" onClick={() => send(latestCustomerMessage)} disabled={sending === latestCustomerMessage.id || !(drafts[latestCustomerMessage.id] || '').trim()}>{sending === latestCustomerMessage.id ? 'Saving…' : 'Save reply'}</button></div>
        </section>;
      })}
    </div> : <div className="empty"><MessageSquare size={24}/><strong>No customer messages yet</strong><span>Feedback and change requests from proposal links will appear here.</span></div>}
  </>;
}

function BusinessOverview({ jobs, payments, tips, expenses, loading }) {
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
          {label:'Expenses',value:costs(period.key),note:'Recorded business costs'},
          {label:'Net cash profit',value:received(period.key) + tipIncome(period.key) - costs(period.key),note:'Payments + tips − expenses'}
        ];
        return <section className="panel" key={period.key} style={{marginBottom:16}}>
          <div className="panel-title"><div><h3>{period.label}</h3><p>{period.key === 'all' ? 'All recorded activity, including historical payments without dates.' : 'Payments, tips, and expenses use their recorded dates; completed work uses the scheduled job date.'}</p></div></div>
          <div className="payment-summary-grid">{rows.map(row => <div className="payment-summary-card" key={row.label}><span>{row.label}</span><strong>{money(row.value)}</strong><small>{row.note}</small></div>)}</div>
        </section>;
      })}
      <div className="payment-summary-grid">
        <div className="payment-summary-card"><span>Outstanding balances</span><strong>{money(outstanding)}</strong><small>Approved and completed jobs</small></div>
        <div className="payment-summary-card"><span>Business miles this year</span><strong>{miles.toLocaleString('en-US',{maximumFractionDigits:1})} mi</strong><small>Recorded job mileage</small></div>
        <div className="payment-summary-card"><span>Estimated mileage deduction</span><strong>{money(mileageEstimate)}</strong><small>2026 IRS rates applied by trip date</small></div>
      </div>
      <small className="payment-help">Undated historical payments are included in all-time payments received, but not assigned to a month or year. Net cash profit is a bookkeeping view, not taxable profit. The mileage estimate is separate and is not subtracted from cash profit; confirm eligibility and vehicle-expense method for tax filing.</small>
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
        <label>Related job (optional)<select value={bookingId} onChange={e=>setBookingId(e.target.value)}><option value="">General business expense</option>{jobs.map(job=><option key={job.id} value={job.id}>{job.customer} — {job.service}</option>)}</select></label>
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
        <button className="text-button" type="button" onClick={()=>onDelete(item.id)}>Delete</button>
      </div>;
    })}</div> : <div className="empty"><strong>No expenses recorded yet</strong><span>Add your first purchase above.</span></div>}
  </>;
}


function Dashboard({ jobs, pending, today, loading, onPage, onFilter, onView, onNew, onStatus, onAdjust, onPropose }) {
  const upcoming = jobs.slice(0, 4);
  return <>
    <PageHeading eyebrow="YOUR BUSINESS AT A GLANCE" title="Good to see you." desc="Here's what's happening with Dusty's Handy Services." action={<button className="primary" onClick={onNew}><Plus size={17}/> Add booking</button>}/>
    <div className="welcome-strip"><div className="welcome-icon"><Hammer size={22}/></div><div><strong>Let's get to work.</strong><span>Keep your jobs, schedule, and customers in one place.</span></div><span className="welcome-tag">BETA PREVIEW</span></div>
    <div className="needs-attention"><div><strong>Needs attention</strong><span>{pending + jobs.filter(j => j.proposalStatus === 'awaiting_customer').length} item(s) to review</span></div><button className="text-button" onClick={() => onFilter('Needs approval')}>Review new requests <ArrowUpRight size={15}/></button><button className="text-button" onClick={() => onFilter('Awaiting customer')}>Check revised offers <ArrowUpRight size={15}/></button></div>
    <div className="stats-grid">
      <Stat icon={CalendarCheck} label="Today's jobs" value={today} note="On your schedule" onClick={() => onFilter('Today')}/>
      <Stat icon={ClipboardList} label="Needs your approval" value={pending} note="Customer requests" alert={pending > 0} onClick={() => onFilter('Needs approval')}/>
      <Stat icon={Users} label="Total bookings" value={jobs.length} note="All appointments" onClick={() => onFilter('All')}/>
      <Stat icon={Clock3} label="Awaiting customer" value={jobs.filter(j => j.proposalStatus === 'awaiting_customer').length} note="Revised offers sent" onClick={() => onFilter('Awaiting customer')}/>
    </div>
    <div className="section-head"><div><h2>Upcoming bookings</h2><p>Your next scheduled work</p></div><button className="text-button" onClick={() => onPage('Bookings')}>View all <ArrowUpRight size={15}/></button></div>
    <div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : upcoming.length ? upcoming.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onView}/>) : <Empty/>}</div>
    <div className="bottom-grid"><div className="panel quick-panel"><div className="panel-title"><div><h3>Quick actions</h3><p>Common things you'll do</p></div></div><button className="quick-action" onClick={onNew}><span className="quick-icon"><Plus/></span><span><b>Create a booking</b><small>Add a customer appointment</small></span><ChevronRight/></button><button className="quick-action" onClick={() => onPage('Services')}><span className="quick-icon"><Wrench/></span><span><b>Manage services</b><small>Set what customers can book</small></span><ChevronRight/></button></div>
      <div className="panel hours-panel"><div className="panel-title"><div><h3>Working hours</h3><p>Your current weekly availability</p></div><Clock3 size={18}/></div><div className="hours-row"><span>Mon, Tue, Thu, Fri</span><b>9–2 · 5–10</b></div><div className="hours-row"><span>Wednesday</span><b>10–2 · 5–10</b></div><div className="hours-row"><span>Saturday & Sunday</span><b>Flexible</b></div><small className="muted">Calendar sync will be configured in a later step.</small></div></div>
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
  return <div className="job-row-wrap"><div className="job-row"><div className="date-tile"><CalendarDays size={17}/><span>{job.date}</span></div><div className="job-main"><strong>{job.service}</strong><span>{job.customer} · {job.time}{job.duration ? ` · ${job.duration} hr` : ''}</span><small><MapPin size={12}/>{job.address}</small>{job.notes && <small className="job-notes">Job details: {renderNotesWithLinks(job.notes)}</small>}{job.photoUrls?.length > 0 && <div className="job-photo-links">{job.photoUrls.map((url,index)=><a key={index} href={url} target="_blank" rel="noreferrer">View photo {index+1}</a>)}</div>}</div><div className="job-price">{job.price ? `$ ${job.price}` : 'Estimate'}{adjusted > 0 && <small className="adjusted-label">Final price</small>}</div><div className={job.status === 'Completed' ? 'status completed' : job.status === 'Declined' ? 'status declined' : pending || awaitingCustomer ? 'status pending' : 'status approved'}>{job.status}</div><div className="job-actions"><button className="adjust-link" onClick={() => onView(job.id)}>Details</button>{pending && <><button className="approve" onClick={() => onStatus(job.id, 'Approved')} title="Approve"><Check size={16}/></button><button className="decline" onClick={() => onStatus(job.id, 'Declined')} title="Decline"><X size={16}/></button></>}{(pending || awaitingCustomer) && <button className="adjust-link" onClick={() => onPropose(job)} title="Adjust booking and send to customer">Adjust &amp; Send</button>}</div></div>{job.proposalStatus && <div className="proposal-status">Revised offer: {job.proposalStatus === 'awaiting_customer' ? 'Waiting for customer response' : job.proposalStatus === 'accepted' ? 'Accepted by customer' : job.proposalStatus === 'declined' ? 'Declined by customer' : job.proposalStatus}</div>}{job.status === 'Approved' && originalPrice > 0 && <div className="adjustment-area">{adjusted > 0 && <div className="adjustment-summary">Original: ${originalPrice} · Adjustment: -${adjusted} · Final: ${job.price}{job.adjustmentReason ? ` · ${job.adjustmentReason}` : ''}</div>}<button className="adjust-link" onClick={() => setEditing(!editing)}>{adjusted > 0 ? 'Edit price adjustment' : 'Adjust final price / refund'}</button>{editing && <form className="adjust-form" onSubmit={submitAdjustment}><label>Adjustment amount<select value={amount} onChange={e=>setAmount(e.target.value)}><option value="25">30 minutes — $25</option><option value="50">1 hour — $50</option><option value="75">1.5 hours — $75</option><option value="custom">Custom amount</option></select></label>{amount === 'custom' && <label>Custom amount ($)<input type="number" min="0" max={originalPrice} step="0.01" value={customAmount} onChange={e=>setCustomAmount(e.target.value)} required/></label>}<label>Reason<input value={reason} onChange={e=>setReason(e.target.value)} required/></label><div className="adjust-preview">Original ${originalPrice} − adjustment ${Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))} = final ${originalPrice-Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))}</div><div className="adjust-actions"><button type="button" className="secondary" onClick={()=>setEditing(false)}>Cancel</button><button type="submit" className="primary">Save adjustment</button></div><small>Records a price adjustment only. A real card refund requires payment processing to be connected.</small></form>}</div>}</div>;
}


function calendarDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calendarStatus(job) {
  if (job.status === 'Completed') return { label: 'Completed', className: 'completed' };
  if (job.status === 'Declined' || job.proposalStatus === 'declined') return { label: 'Declined', className: 'declined' };
  if (job.status === 'Awaiting customer approval' || job.proposalStatus === 'awaiting_customer') return { label: 'Awaiting customer', className: 'customer' };
  if (job.status === 'Needs approval') return { label: 'Needs approval', className: 'pending' };
  return { label: 'Approved', className: 'approved' };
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
    <PageHeading eyebrow="YOUR WORK SCHEDULE" title="Calendar" desc="Every booking, with a clear marker for its current stage."/>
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
          {dayJobs.length > 0 && <span className="calendar-day-count">{dayJobs.length} {dayJobs.length === 1 ? 'job' : 'jobs'}</span>}
          <span className="calendar-day-dots">{Array.from(new Set(dayJobs.map(job => calendarStatus(job).className))).slice(0, 5).map(status => <i key={status} className={`calendar-dot ${status}`}/>)}</span>
          {viewMode === 'week' && dayJobs.slice(0, 2).map(job => <span key={job.id} className={`calendar-week-job ${calendarStatus(job).className}`}>{job.time} · {job.customer}</span>)}
        </button>;
      })}
    </div>
    <section className="calendar-day-detail">
      <div className="calendar-day-heading"><div><div className="eyebrow">DAILY SCHEDULE</div><h2>{selected.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h2></div><span>{selectedJobs.length} {selectedJobs.length === 1 ? 'booking' : 'bookings'}</span></div>
      {loading ? <div className="empty">Loading your schedule…</div> : selectedJobs.length ? <div className="calendar-appointments">{selectedJobs.slice().sort((a,b) => String(a.rawTime || '').localeCompare(String(b.rawTime || ''))).map(job => {
        const stage = calendarStatus(job);
        return <button type="button" key={job.id} className="calendar-appointment" onClick={() => onView(job.id)}>
          <i className={`calendar-dot ${stage.className}`}/>
          <span className="calendar-appointment-main"><strong>{job.time} · {job.customer}</strong><small>{job.service}{job.address ? ` · ${job.address}` : ''}</small></span>
          <span className={`calendar-stage ${stage.className}`}>{stage.label}</span>
          <span className="calendar-open">Details ›</span>
        </button>;
      })}</div> : <div className="calendar-empty"><CalendarDays size={22}/><strong>No bookings on this date</strong><span>Choose another date to see its appointments.</span></div>}
    </section>
  </div>;
}

function Bookings({jobs, loading, initialFilter, selectedBookingId, onSelectBooking, onStatus, onPayment, onMileage, onSaveExpense, expenses, tips = [], payments = [], onSaveTip, onComplete, onNew, onAdjust, onPropose}) {
  const [filter, setFilter] = useState(initialFilter || 'All');
  useEffect(() => { if (initialFilter) setFilter(initialFilter); }, [initialFilter]);
  const filters = [
    { label: 'All', count: jobs.length, test: () => true },
    { label: 'Today', count: jobs.filter(j => j.date === 'Today').length, test: j => j.date === 'Today' },
    { label: 'Needs approval', count: jobs.filter(j => j.status === 'Needs approval').length, test: j => j.status === 'Needs approval' },
    { label: 'Awaiting customer', count: jobs.filter(j => j.proposalStatus === 'awaiting_customer').length, test: j => j.proposalStatus === 'awaiting_customer' },
    { label: 'Approved', count: jobs.filter(j => j.status === 'Approved').length, test: j => j.status === 'Approved' },
    { label: 'Declined', count: jobs.filter(j => j.status === 'Declined').length, test: j => j.status === 'Declined' },
    { label: 'Revised accepted', count: jobs.filter(j => j.proposalStatus === 'accepted').length, test: j => j.proposalStatus === 'accepted' },
    { label: 'Revised declined', count: jobs.filter(j => j.proposalStatus === 'declined').length, test: j => j.proposalStatus === 'declined' },
    { label: 'Completed', count: jobs.filter(j => j.status === 'Completed').length, test: j => j.status === 'Completed' }
  ];
  const activeFilter = filters.find(f => f.label === filter) || filters[0];
  const filtered = jobs.filter(activeFilter.test);
  const selectedJob = jobs.find(job => job.id === selectedBookingId);
  if (selectedJob) return <BookingDetails job={selectedJob} onBack={() => onSelectBooking(null)} onStatus={onStatus} onPayment={onPayment} onMileage={onMileage} onSaveExpense={onSaveExpense} expenses={expenses} tips={tips} payments={payments} onSaveTip={onSaveTip} onComplete={onComplete} onPropose={onPropose}/>;
  return <><PageHeading eyebrow="SCHEDULE & CUSTOMER REQUESTS" title="Bookings" desc="Review requests and keep track of upcoming jobs." action={<button className="primary" onClick={onNew}><Plus size={17}/> New booking</button>}/><div className="filters">{filters.map(f => <button key={f.label} className={filter === f.label ? 'filter active' : 'filter'} onClick={() => setFilter(f.label)}>{f.label} ({f.count})</button>)}</div><div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : filtered.length ? filtered.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onSelectBooking}/>) : <Empty/>}</div></>;
}


function paymentAmounts(job) {
  const total = Number(job.price || 0);
  const paid = Math.min(total, Math.max(0, Number(job.amountPaid || 0)));
  return { total, paid, remaining: Math.max(0, total - paid), status: paid <= 0 ? 'Unpaid' : paid >= total ? 'Paid' : 'Partially paid' };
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
        <span className="payment-row-main"><strong>{job.customer}</strong><small>{job.service} · {job.date}</small></span>
        <span className="payment-row-balance"><strong>${p.remaining.toFixed(2)} owed</strong><small>${p.paid.toFixed(2)} of ${p.total.toFixed(2)} paid</small></span>
        <span className={'payment-status ' + p.status.toLowerCase().replace(' ', '-')}>{p.status}</span><span className="calendar-open">Details ›</span>
      </button>; })}
    </div> : <Empty/>}
    <div className="section-head"><div><h2>Payment history</h2><p>Individual payments, including transferred historical balances.</p></div><span>{payments.length} entries</span></div>
    {loadingPayments ? <div className="empty">Loading payment history…</div> : payments.length ? <div className="payment-list">{payments.map(item => { const job = jobs.find(entry => entry.id === item.booking_id); return <div className="payment-row" key={item.id}><span className="payment-row-main"><strong>{job?.customer || 'Booking'}</strong><small>{job ? job.service + ' · ' : ''}{item.payment_date || 'Historical date not recorded'} · {item.payment_method}</small>{item.is_historical && <small>Opening balance transferred from previous records</small>}</span><span className="payment-row-balance"><strong>${Number(item.amount).toFixed(2)}</strong></span></div>; })}</div> : <div className="empty">No individual payments recorded yet.</div>}
  </>;
}
function BookingDetails({job, onBack, onStatus, onPayment, onMileage, onSaveExpense, expenses = [], tips = [], payments = [], onSaveTip, onComplete, onPropose}) {
  const [showCompletionMessage, setShowCompletionMessage] = useState(false);
  const [mileageInput, setMileageInput] = useState(String(job.businessMiles || 0));
  const [savingMileage, setSavingMileage] = useState(false);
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
  const [completionMessage, setCompletionMessage] = useState("Hi " + job.customer + ", thanks for choosing Dusty's Handy Services! Your " + job.service + " has been completed. Final total: $" + Number(job.price || 0).toFixed(2) + ". We appreciate your business and hope to help you again!");
  const pending = job.status === 'Needs approval';
  const awaiting = job.status === 'Awaiting customer approval';
  const amountPaid = Math.min(Number(job.price || 0), Math.max(0, Number(job.amountPaid || 0)));
  const remaining = Math.max(0, Number(job.price || 0) - amountPaid);
  const paymentLabel = amountPaid <= 0 ? 'Unpaid' : remaining <= 0 ? 'Paid' : 'Partially paid';
  const saveMileage = async () => {
    setSavingMileage(true);
    await onMileage(job.id, mileageInput);
    setSavingMileage(false);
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
    <button className="text-button back-to-bookings" onClick={onBack}>‹ Back to bookings</button>
    <PageHeading eyebrow="BOOKING DETAILS" title={job.customer || 'Customer booking'} desc={job.service}/>
    <div className="details-status-row"><span className={job.status === 'Completed' ? 'status completed' : job.status === 'Declined' ? 'status declined' : pending || awaiting ? 'status pending' : 'status approved'}>{job.status}</span>{job.proposalStatus && <span className="proposal-status">Revised offer: {job.proposalStatus === 'awaiting_customer' ? 'Waiting for customer response' : job.proposalStatus === 'accepted' ? 'Accepted by customer' : 'Declined by customer'}</span>}</div>
    <div className="details-grid">
      <section className="panel details-panel"><h3>Appointment</h3><p><b>Service</b><span>{job.service}</span></p><p><b>Date</b><span>{job.rawDate || job.date}</span></p><p><b>Time</b><span>{job.time}</span></p><p><b>Duration</b><span>{job.duration ? job.duration + ' hours' : 'Quote required'}</span></p><p><b>Price</b><span>{job.price ? '$' + Number(job.price).toFixed(2) : 'Quote required'}</span></p><p><b>Booking type</b><span>{job.type}</span></p></section>
      <section className="panel details-panel"><h3>Customer contact</h3><p><b>Name</b><span>{job.customer}</span></p><p><b>Phone</b><span>{job.phone || 'Not provided'}</span></p><p><b>Email</b><span>{job.email || 'Not provided'}</span></p><p><b>Job address</b><span>{job.address || 'Not provided'}</span></p><div className="details-contact-actions">{job.phone && <><a className="secondary" href={'tel:' + job.phone}><Phone size={15}/> Call</a><a className="secondary" href={'sms:' + job.phone}>Text</a></>}</div></section>
      <section className="panel details-panel"><h3>Business mileage</h3>
        <p><b>Recorded miles</b><strong>{Number(job.businessMiles || 0).toLocaleString('en-US', {maximumFractionDigits:2})} mi</strong></p>
        <label className="payment-input-label">Total round-trip business miles<input type="number" min="0" step="0.1" value={mileageInput} onFocus={event => { if (event.target.value === '0') setMileageInput(''); }} onChange={event => setMileageInput(event.target.value)} placeholder="Example: 24"/></label>
        <button className="primary payment-save" onClick={saveMileage} disabled={savingMileage}>{savingMileage ? 'Saving…' : 'Save mileage'}</button>
        <small className="payment-help">Enter the total miles driven for this job, including the trip there and back. You can update it later.</small>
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
    <div className="details-actions"><h3>Booking actions</h3><div className="details-action-buttons">{pending && <><button className="primary" onClick={() => onStatus(job.id,'Approved')}><Check size={16}/> Approve booking</button><button className="secondary" onClick={() => onStatus(job.id,'Declined')}><X size={16}/> Decline booking</button></>}{(pending || awaiting) && <button className="secondary" onClick={() => onPropose(job)}>Adjust &amp; Send revised offer</button>}{job.status === 'Approved' && !showCompletionMessage && <button className="primary" onClick={() => setShowCompletionMessage(true)}><Check size={16}/> Mark job completed</button>}</div>{showCompletionMessage && <div className="completion-message-panel"><h3>Thank the customer</h3><p>Review or personalize this text before opening Messages.</p><textarea rows="5" value={completionMessage} onChange={event => setCompletionMessage(event.target.value)}/><div className="details-action-buttons"><button className="secondary" onClick={() => setShowCompletionMessage(false)}>Cancel</button><button className="primary" onClick={() => onComplete(job.id, completionMessage)}><Check size={16}/> Mark completed &amp; open text</button></div><small>Messages will open with this text ready. You’ll review it and tap Send.</small></div>}</div>
  </div>;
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
        <span className="payment-row-main"><strong>{job.customer}</strong><small>{job.service} · {job.rawDate || job.date}</small></span>
        <span className="payment-row-balance"><strong>{formatMiles(Number(job.businessMiles || 0))} mi</strong><small>{job.address || 'Job address not listed'}</small></span>
        <span className="calendar-open">Details ›</span>
      </button>)}
    </div> : <div className="empty"><Route size={24}/><strong>No mileage recorded yet</strong><span>Open a booking, enter its round-trip miles, and save.</span></div>}
  </>;
}

function Services() {
  return <><PageHeading eyebrow="WHAT YOU OFFER" title="Your services" desc="A starting list of services for your customers."/><div className="service-grid">{services.map((s,i) => <div className="service-card" key={s.name}><div className="service-symbol"><Wrench size={19}/></div><div className="service-info"><h3>{s.name}</h3><p>{s.detail}</p><strong>{s.price}</strong><small className="service-typical">{s.typical}</small></div><span className={s.mode === 'Instant booking' ? 'service-mode instant' : 'service-mode'}>{s.mode}</span></div>)}</div><div className="info-box"><strong>Pricing includes the first hour.</strong><p>Each service starts at $75 for the first hour. Additional time is billed in 30-minute increments at $25 each ($50 per hour). Customers can request more time; you'll confirm the job scope before approval. For example, grill assembly commonly takes 1.5–3 hours, estimated at $100–$175.</p></div></>;
}

function SettingsPage() {
  return <><PageHeading eyebrow="BUSINESS PROFILE" title="Settings" desc="Your business details and scheduling preferences."/><div className="settings-card"><div className="settings-title"><div className="service-symbol"><Hammer/></div><div><h3>Dusty's Handy Services</h3><p>Business profile</p></div></div><div className="setting-line"><span><Mail size={16}/> Business email</span><b>DustysHandyServices@gmail.com</b></div><div className="setting-line"><span><MapPin size={16}/> Service area</span><b>Festus and surrounding areas, MO</b></div><div className="setting-line"><span><Clock3 size={16}/> Scheduling</span><b>Weekday split shifts · Weekends flexible</b></div></div><div className="info-box"><strong>Calendar connection not active yet.</strong><p>We'll work on connecting your iPhone Calendar after the booking flow is in place. This preview does not read or change your personal calendar.</p></div></>;
}


function ProposalModal({ job, onClose, onSend }) {
  const [date, setDate] = useState(job.rawDate || '');
  const [time, setTime] = useState(job.rawTime || '09:00');
  const [duration, setDuration] = useState(job.duration ? String(job.duration) : '1');
  const [price, setPrice] = useState(String(job.price || 75));
  const [notes, setNotes] = useState(job.notes || '');
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    await onSend({ date, time, duration, price, notes });
    setSaving(false);
  };
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <form className="modal" onSubmit={submit}>
      <div className="modal-head"><div><div className="eyebrow">REVISED BOOKING</div><h2>Adjust &amp; send</h2></div><button type="button" className="icon-button" onClick={onClose}><X/></button></div>
      <p>Update the details below. The customer will receive a text with a secure link to review the changes.</p>
      <label>Customer<input value={job.customer} readOnly/></label>
      <div className="form-grid"><label>New date<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label><label>New time<select required value={time} onChange={e=>setTime(e.target.value)}>{Array.from({length:96},(_,i)=>{const h=Math.floor(i/4),m=(i%4)*15,v=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;return <option key={v} value={v}>{new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</option>;})}</select></label></div>
      <div className="form-grid"><label>Duration<select value={duration} onChange={e=>setDuration(e.target.value)}>{Array.from({length:15},(_,i)=>(i+2)/2).map(hours=><option key={hours} value={hours}>{hours} {hours===1?'hour':'hours'}</option>)}<option value="quote">Quote required</option></select></label><label>Proposed price ($)<input type="number" min="0" step="0.01" required value={price} onChange={e=>setPrice(e.target.value)}/></label></div>
      <label>Job details<textarea rows="3" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Updated job details or notes"/></label>
      <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving?'Preparing text…':'Create proposal & text customer'}</button></div>
    </form>
  </div>;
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
  const [form, setForm] = useState({ customer: '', phone: '', email: '', service: 'Grill assembly', date: '', time: '', street: '', city: '', state: '', zip: '', duration: '1', notes: '' });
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
      service: form.service,
      booking_date: form.date,
      booking_time: form.time,
      address: [form.street.trim(), [form.city.trim(), form.state.trim(), form.zip.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', '),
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
      <form className={`customer-form${validationAttempted ? ' validation-attempted' : ''}`} onSubmit={submit} noValidate>
        <div className="customer-form-heading"><div><h2>Request an appointment</h2><p>Fill in the details below to get started.</p></div><span className="service-mode">Owner approval required</span></div>
        <label>What service do you need?<select value={form.service} onChange={e=>update('service',e.target.value)}>{services.map(s=><option key={s.name} value={s.name}>{s.name}</option>)}</select><small className="customer-typical">{services.find(s=>s.name === form.service)?.typical}</small></label>
        <div className="customer-grid"><label>Your name<input required value={form.customer} onChange={e=>update('customer',e.target.value)} placeholder="Full name"/></label><label>Phone number<input required type="tel" value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="Best number to reach you"/></label></div>
        <label>Email address <span className="optional">(optional)</span><input type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@example.com"/></label>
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
  const calendarData = proposal && proposal.duration !== 'quote' && Number(proposal.duration) > 0 ? (() => {
    const start = new Date(proposal.date + 'T' + String(proposal.time || '').slice(0, 5) + ':00');
    if (Number.isNaN(start.getTime())) return null;
    const end = new Date(start.getTime() + Number(proposal.duration) * 60 * 60 * 1000);
    const calendarDate = value => value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const details = [proposal.notes].filter(Boolean).join('\n\n');
    const title = proposal.service + " - Dusty's Handy Services";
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
      'UID:' + start.getTime() + '-' + encodeURIComponent(proposal.service || 'booking') + '@dustyshandyservices',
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

  useEffect(() => {
    let active = true;
    fetch(`${endpoint}?token=${encodeURIComponent(token)}`, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` } })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'This approval link is no longer available.');
        if (active) setProposal(result.proposal);
      })
      .catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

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
        if (answer !== 'accepted') setProposal(null);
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
      <div className="customer-hero"><div className="eyebrow">DUSTY'S HANDY SERVICES</div><h1>Review your updated booking.</h1><p>Please check the proposed details below and let us know if they work for you.</p></div>
      {loading ? <div className="customer-success">Loading your booking update…</div> : responded ? <div className="customer-success"><div className="success-icon"><Check size={25}/></div><h2>{message}</h2><p>{accepted ? 'Your revised booking is confirmed. Thank you for choosing Dusty\'s Handy Services!' : 'Dusty has been notified of your response. Thank you for getting back to us.'}</p>
        {accepted && proposal && <div className="proposal-review">
          <h3>Confirmed job details</h3>
          <p><strong>Service:</strong> {proposal.service}</p>
          <p><strong>Date:</strong> {new Date(`${proposal.date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p>
          <p><strong>Time:</strong> {formatBookingTime(proposal.time)}</p>
          <p><strong>Estimated duration:</strong> {proposal.duration === 'quote' ? 'Quote required' : `${proposal.duration} hours`}</p>
          <p><strong>Agreed price:</strong> ${Number(proposal.price).toFixed(2)}</p>
          {proposal.notes && <p><strong>Job details:</strong> {proposal.notes}</p>}
          {calendarData ? <div className="modal-actions calendar-actions"><a className="primary" href={calendarData.google} target="_blank" rel="noreferrer">Add to Google Calendar</a><button className="primary" type="button" onClick={downloadAppleCalendar}>Add to Apple Calendar</button></div> : <p className="customer-disclaimer">Dusty will confirm the scheduling details for this quote-required job.</p>}
          <p className="customer-disclaimer">You can take a screenshot of these details for your records.</p>
        </div>}
      </div> : proposal ? <div className="customer-success">
        <h2>{proposal.service}</h2>
        <div className="proposal-review"><p><strong>Date:</strong> {new Date(`${proposal.date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p><p><strong>Time:</strong> {formatBookingTime(proposal.time)}</p><p><strong>Estimated duration:</strong> {proposal.duration === 'quote' ? 'Quote required' : `${proposal.duration} hours`}</p><p><strong>Proposed price:</strong> ${Number(proposal.price).toFixed(2)}</p>{proposal.notes && <p><strong>Job details:</strong> {proposal.notes}</p>}</div>
        <p>Accepting confirms these revised booking details. If something does not work, you can decline with a reason or ask Dusty a question without declining.</p>
        {proposal.conversation?.length > 0 && <section className="proposal-review"><h3>Conversation</h3>{proposal.conversation.map((entry,index)=><p key={entry.id || index}><strong>{entry.sender === 'owner' ? 'Dusty' : 'You'} · {new Date(entry.created_at).toLocaleString()}</strong>{entry.reason && <><br/><strong>Reason:</strong> {entry.reason}</>}<br/>{entry.message}</p>)}</section>}
        {proposal.canRespond === false && <p className="customer-disclaimer">This proposal has already been answered. You can still review the conversation above.</p>}
        {message && <p className="customer-disclaimer" role="status">{message}</p>}
        {proposal.canRespond !== false && (!mode ? <div className="modal-actions">
          <button className="secondary" disabled={busy} onClick={()=>setMode('decline')}>Decline changes</button>
          <button className="secondary" disabled={busy} onClick={()=>setMode('contact')}>Request changes / Contact Dusty</button>
          <button className="primary" disabled={busy} onClick={()=>respond('accepted')}>{busy?'Sending…':'Accept changes'}</button>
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

const isRecoveryLink = window.location.hash.includes('type=recovery') || new URLSearchParams(window.location.search).get('type') === 'recovery' || new URLSearchParams(window.location.search).has('code');
const isProposalLink = new URLSearchParams(window.location.search).has('proposal');
createRoot(document.getElementById('root')).render(isRecoveryLink ? <PasswordRecovery/> : isProposalLink ? <CustomerProposal/> : window.location.search.includes('book') ? <CustomerBooking/> : <AuthGate/>);

function InventoryPage({ items, loading, onSave }) {
  const blank={name:'',description:'',purchase_cost:'',selling_price:'',quantity_on_hand:'0',reorder_level:'0'};
  const [form,setForm]=useState(blank);
  const [saving,setSaving]=useState(false);
  const [editingId,setEditingId]=useState(null);
  const update=(key,value)=>setForm(current=>({...current,[key]:value}));
  const submit=async event=>{
    event.preventDefault();
    if(!form.name.trim()) return;
    setSaving(true);
    const ok=await onSave({...form,id:editingId,purchase_cost:Number(form.purchase_cost||0),selling_price:Number(form.selling_price||0),quantity_on_hand:Number(form.quantity_on_hand||0),reorder_level:Number(form.reorder_level||0)});
    setSaving(false);
    if(ok){setForm(blank);setEditingId(null);}
  };
  const edit=item=>{
    setEditingId(item.id);
    setForm({name:item.name||'',description:item.description||'',purchase_cost:String(item.purchase_cost??0),selling_price:String(item.selling_price??0),quantity_on_hand:String(item.quantity_on_hand??0),reorder_level:String(item.reorder_level??0)});
    window.scrollTo({top:0,behavior:'smooth'});
  };
  const money=value=>'$'+Number(value||0).toFixed(2);
  const activeItems=items.filter(item=>item.active!==false);
  const inventoryValue=activeItems.reduce((sum,item)=>sum+Number(item.purchase_cost||0)*Number(item.quantity_on_hand||0),0);
  return <>
    <PageHeading eyebrow="PRODUCTS & STOCK" title="Inventory" desc="Keep track of items you may use on jobs or offer customers for purchase."/>
    <div className="payment-summary-grid">
      <div className="payment-summary-card"><span>Active products</span><strong>{activeItems.length}</strong><small>Items available to use or sell</small></div>
      <div className="payment-summary-card"><span>Stock on hand</span><strong>{activeItems.reduce((sum,item)=>sum+Number(item.quantity_on_hand||0),0).toLocaleString('en-US',{maximumFractionDigits:2})}</strong><small>Total quantity across products</small></div>
      <div className="payment-summary-card"><span>Inventory at cost</span><strong>{money(inventoryValue)}</strong><small>Quantity on hand × purchase cost</small></div>
    </div>
    <form className="panel expense-form" onSubmit={submit}>
      <div className="panel-title"><div><h3>{editingId?'Update inventory item':'Add an inventory item'}</h3><p>Add it once here, then we can make it selectable directly from a job.</p></div></div>
      <label>Product name<input required value={form.name} onChange={event=>update('name',event.target.value)} placeholder="Example: 16×25 furnace filter"/></label>
      <label>Description (optional)<input value={form.description} onChange={event=>update('description',event.target.value)} placeholder="Size, brand, notes, etc."/></label>
      <div className="form-grid">
        <label>What it costs you ($)<input type="number" min="0" step="0.01" value={form.purchase_cost} onChange={event=>update('purchase_cost',event.target.value)} placeholder="0.00"/></label>
        <label>Customer price ($)<input type="number" min="0" step="0.01" value={form.selling_price} onChange={event=>update('selling_price',event.target.value)} placeholder="0.00"/></label>
        <label>Quantity on hand<input type="number" min="0" step="0.01" required value={form.quantity_on_hand} onChange={event=>update('quantity_on_hand',event.target.value)}/></label>
        <label>Low-stock reminder at<input type="number" min="0" step="0.01" value={form.reorder_level} onChange={event=>update('reorder_level',event.target.value)} placeholder="0 = no reminder"/></label>
      </div>
      <div className="price-preview"><span>Estimated margin per item</span><strong>{money(Number(form.selling_price||0)-Number(form.purchase_cost||0))}</strong><small>Customer price minus your purchase cost. This is not counted as a tip.</small></div>
      <div className="modal-actions"><button className="primary" type="submit" disabled={saving}>{saving?'Saving…':editingId?'Save changes':<><Plus size={16}/> Add item</>}</button>{editingId&&<button className="secondary" type="button" onClick={()=>{setForm(blank);setEditingId(null);}}>Cancel</button>}</div>
    </form>
    <div className="section-head"><div><h2>Your products</h2><p>Update cost, customer price, or stock whenever you restock.</p></div><span>{activeItems.length} items</span></div>
    {loading?<div className="empty">Loading inventory…</div>:activeItems.length?<div className="payment-list">{activeItems.map(item=>{const low=Number(item.reorder_level||0)>0&&Number(item.quantity_on_hand||0)<=Number(item.reorder_level||0);return <div className="payment-row inventory-row" key={item.id}>
      <span className="payment-row-main"><strong>{item.name}</strong><small>{item.description||'No description'}</small><small>Cost {money(item.purchase_cost)} · Customer price {money(item.selling_price)} · Margin {money(Number(item.selling_price||0)-Number(item.purchase_cost||0))}</small></span>
      <span className="payment-row-balance"><strong>{Number(item.quantity_on_hand||0).toLocaleString('en-US',{maximumFractionDigits:2})} on hand</strong><small>{low?'Low stock — restock reminder':Number(item.reorder_level||0)>0?'Reminder at '+item.reorder_level:'No low-stock reminder'}</small></span>
      <button type="button" className="text-button" onClick={()=>edit(item)}>Edit</button>
    </div>;})}</div>:<div className="empty"><Package size={24}/><strong>No inventory items yet</strong><span>Add filters, power strips, supplies, or anything you plan to keep on hand.</span></div>}
  </>;
}

function PageHeading({eyebrow, title, desc, action}) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>;
}

function Dashboard({ jobs, pending, today, loading, onPage, onFilter, onView, onNew, onStatus, onAdjust, onPropose }) {
  const upcoming = jobs.slice(0, 4);
  return <>
    <PageHeading eyebrow="YOUR BUSINESS AT A GLANCE" title="Good to see you." desc="Here's what's happening with Dusty's Handy Services." action={<button className="primary" onClick={onNew}><Plus size={17}/> Add booking</button>}/>
    <div className="welcome-strip"><div className="welcome-icon"><Hammer size={22}/></div><div><strong>Let's get to work.</strong><span>Keep your jobs, schedule, and customers in one place.</span></div><span className="welcome-tag">BETA PREVIEW</span></div>
    <div className="needs-attention"><div><strong>Needs attention</strong><span>{pending + jobs.filter(j => j.proposalStatus === 'awaiting_customer').length} item(s) to review</span></div><button className="text-button" onClick={() => onFilter('Needs approval')}>Review new requests <ArrowUpRight size={15}/></button><button className="text-button" onClick={() => onFilter('Awaiting customer')}>Check revised offers <ArrowUpRight size={15}/></button></div>
    <div className="stats-grid">
      <Stat icon={CalendarCheck} label="Today's jobs" value={today} note="On your schedule" onClick={() => onFilter('Today')}/>
      <Stat icon={ClipboardList} label="Needs your approval" value={pending} note="Customer requests" alert={pending > 0} onClick={() => onFilter('Needs approval')}/>
      <Stat icon={Users} label="Total bookings" value={jobs.length} note="All appointments" onClick={() => onFilter('All')}/>
      <Stat icon={Clock3} label="Awaiting customer" value={jobs.filter(j => j.proposalStatus === 'awaiting_customer').length} note="Revised offers sent" onClick={() => onFilter('Awaiting customer')}/>
    </div>
    <div className="section-head"><div><h2>Upcoming bookings</h2><p>Your next scheduled work</p></div><button className="text-button" onClick={() => onPage('Bookings')}>View all <ArrowUpRight size={15}/></button></div>
    <div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : upcoming.length ? upcoming.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onView}/>) : <Empty/>}</div>
    <div className="bottom-grid"><div className="panel quick-panel"><div className="panel-title"><div><h3>Quick actions</h3><p>Common things you'll do</p></div></div><button className="quick-action" onClick={onNew}><span className="quick-icon"><Plus/></span><span><b>Create a booking</b><small>Add a customer appointment</small></span><ChevronRight/></button><button className="quick-action" onClick={() => onPage('Services')}><span className="quick-icon"><Wrench/></span><span><b>Manage services</b><small>Set what customers can book</small></span><ChevronRight/></button></div>
      <div className="panel hours-panel"><div className="panel-title"><div><h3>Working hours</h3><p>Your current weekly availability</p></div><Clock3 size={18}/></div><div className="hours-row"><span>Mon, Tue, Thu, Fri</span><b>9–2 · 5–10</b></div><div className="hours-row"><span>Wednesday</span><b>10–2 · 5–10</b></div><div className="hours-row"><span>Saturday & Sunday</span><b>Flexible</b></div><small className="muted">Calendar sync will be configured in a later step.</small></div></div>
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
  return <div className="job-row-wrap"><div className="job-row"><div className="date-tile"><CalendarDays size={17}/><span>{job.date}</span></div><div className="job-main"><strong>{job.service}</strong><span>{job.customer} · {job.time}{job.duration ? ` · ${job.duration} hr` : ''}</span><small><MapPin size={12}/>{job.address}</small>{job.notes && <small className="job-notes">Job details: {renderNotesWithLinks(job.notes)}</small>}{job.photoUrls?.length > 0 && <div className="job-photo-links">{job.photoUrls.map((url,index)=><a key={index} href={url} target="_blank" rel="noreferrer">View photo {index+1}</a>)}</div>}</div><div className="job-price">{job.price ? `$ ${job.price}` : 'Estimate'}{adjusted > 0 && <small className="adjusted-label">Final price</small>}</div><div className={job.status === 'Completed' ? 'status completed' : job.status === 'Declined' ? 'status declined' : pending || awaitingCustomer ? 'status pending' : 'status approved'}>{job.status}</div><div className="job-actions"><button className="adjust-link" onClick={() => onView(job.id)}>Details</button>{pending && <><button className="approve" onClick={() => onStatus(job.id, 'Approved')} title="Approve"><Check size={16}/></button><button className="decline" onClick={() => onStatus(job.id, 'Declined')} title="Decline"><X size={16}/></button></>}{(pending || awaitingCustomer) && <button className="adjust-link" onClick={() => onPropose(job)} title="Adjust booking and send to customer">Adjust &amp; Send</button>}</div></div>{job.proposalStatus && <div className="proposal-status">Revised offer: {job.proposalStatus === 'awaiting_customer' ? 'Waiting for customer response' : job.proposalStatus === 'accepted' ? 'Accepted by customer' : job.proposalStatus === 'declined' ? 'Declined by customer' : job.proposalStatus}</div>}{job.status === 'Approved' && originalPrice > 0 && <div className="adjustment-area">{adjusted > 0 && <div className="adjustment-summary">Original: ${originalPrice} · Adjustment: -${adjusted} · Final: ${job.price}{job.adjustmentReason ? ` · ${job.adjustmentReason}` : ''}</div>}<button className="adjust-link" onClick={() => setEditing(!editing)}>{adjusted > 0 ? 'Edit price adjustment' : 'Adjust final price / refund'}</button>{editing && <form className="adjust-form" onSubmit={submitAdjustment}><label>Adjustment amount<select value={amount} onChange={e=>setAmount(e.target.value)}><option value="25">30 minutes — $25</option><option value="50">1 hour — $50</option><option value="75">1.5 hours — $75</option><option value="custom">Custom amount</option></select></label>{amount === 'custom' && <label>Custom amount ($)<input type="number" min="0" max={originalPrice} step="0.01" value={customAmount} onChange={e=>setCustomAmount(e.target.value)} required/></label>}<label>Reason<input value={reason} onChange={e=>setReason(e.target.value)} required/></label><div className="adjust-preview">Original ${originalPrice} − adjustment ${Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))} = final ${originalPrice-Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))}</div><div className="adjust-actions"><button type="button" className="secondary" onClick={()=>setEditing(false)}>Cancel</button><button type="submit" className="primary">Save adjustment</button></div><small>Records a price adjustment only. A real card refund requires payment processing to be connected.</small></form>}</div>}</div>;
}


function calendarDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calendarStatus(job) {
  if (job.status === 'Completed') return { label: 'Completed', className: 'completed' };
  if (job.status === 'Declined' || job.proposalStatus === 'declined') return { label: 'Declined', className: 'declined' };
  if (job.status === 'Awaiting customer approval' || job.proposalStatus === 'awaiting_customer') return { label: 'Awaiting customer', className: 'customer' };
  if (job.status === 'Needs approval') return { label: 'Needs approval', className: 'pending' };
  return { label: 'Approved', className: 'approved' };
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
    <PageHeading eyebrow="YOUR WORK SCHEDULE" title="Calendar" desc="Every booking, with a clear marker for its current stage."/>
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
          {dayJobs.length > 0 && <span className="calendar-day-count">{dayJobs.length} {dayJobs.length === 1 ? 'job' : 'jobs'}</span>}
          <span className="calendar-day-dots">{Array.from(new Set(dayJobs.map(job => calendarStatus(job).className))).slice(0, 5).map(status => <i key={status} className={`calendar-dot ${status}`}/>)}</span>
          {viewMode === 'week' && dayJobs.slice(0, 2).map(job => <span key={job.id} className={`calendar-week-job ${calendarStatus(job).className}`}>{job.time} · {job.customer}</span>)}
        </button>;
      })}
    </div>
    <section className="calendar-day-detail">
      <div className="calendar-day-heading"><div><div className="eyebrow">DAILY SCHEDULE</div><h2>{selected.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h2></div><span>{selectedJobs.length} {selectedJobs.length === 1 ? 'booking' : 'bookings'}</span></div>
      {loading ? <div className="empty">Loading your schedule…</div> : selectedJobs.length ? <div className="calendar-appointments">{selectedJobs.slice().sort((a,b) => String(a.rawTime || '').localeCompare(String(b.rawTime || ''))).map(job => {
        const stage = calendarStatus(job);
        return <button type="button" key={job.id} className="calendar-appointment" onClick={() => onView(job.id)}>
          <i className={`calendar-dot ${stage.className}`}/>
          <span className="calendar-appointment-main"><strong>{job.time} · {job.customer}</strong><small>{job.service}{job.address ? ` · ${job.address}` : ''}</small></span>
          <span className={`calendar-stage ${stage.className}`}>{stage.label}</span>
          <span className="calendar-open">Details ›</span>
        </button>;
      })}</div> : <div className="calendar-empty"><CalendarDays size={22}/><strong>No bookings on this date</strong><span>Choose another date to see its appointments.</span></div>}
    </section>
  </div>;
}

function Bookings({jobs, loading, initialFilter, selectedBookingId, onSelectBooking, onStatus, onPayment, onMileage, onSaveExpense, expenses, tips = [], payments = [], onSaveTip, onComplete, onNew, onAdjust, onPropose}) {
  const [filter, setFilter] = useState(initialFilter || 'All');
  useEffect(() => { if (initialFilter) setFilter(initialFilter); }, [initialFilter]);
  const filters = [
    { label: 'All', count: jobs.length, test: () => true },
    { label: 'Today', count: jobs.filter(j => j.date === 'Today').length, test: j => j.date === 'Today' },
    { label: 'Needs approval', count: jobs.filter(j => j.status === 'Needs approval').length, test: j => j.status === 'Needs approval' },
    { label: 'Awaiting customer', count: jobs.filter(j => j.proposalStatus === 'awaiting_customer').length, test: j => j.proposalStatus === 'awaiting_customer' },
    { label: 'Approved', count: jobs.filter(j => j.status === 'Approved').length, test: j => j.status === 'Approved' },
    { label: 'Declined', count: jobs.filter(j => j.status === 'Declined').length, test: j => j.status === 'Declined' },
    { label: 'Revised accepted', count: jobs.filter(j => j.proposalStatus === 'accepted').length, test: j => j.proposalStatus === 'accepted' },
    { label: 'Revised declined', count: jobs.filter(j => j.proposalStatus === 'declined').length, test: j => j.proposalStatus === 'declined' },
    { label: 'Completed', count: jobs.filter(j => j.status === 'Completed').length, test: j => j.status === 'Completed' }
  ];
  const activeFilter = filters.find(f => f.label === filter) || filters[0];
  const filtered = jobs.filter(activeFilter.test);
  const selectedJob = jobs.find(job => job.id === selectedBookingId);
  if (selectedJob) return <BookingDetails job={selectedJob} onBack={() => onSelectBooking(null)} onStatus={onStatus} onPayment={onPayment} onMileage={onMileage} onSaveExpense={onSaveExpense} expenses={expenses} tips={tips} payments={payments} onSaveTip={onSaveTip} onComplete={onComplete} onPropose={onPropose}/>;
  return <><PageHeading eyebrow="SCHEDULE & CUSTOMER REQUESTS" title="Bookings" desc="Review requests and keep track of upcoming jobs." action={<button className="primary" onClick={onNew}><Plus size={17}/> New booking</button>}/><div className="filters">{filters.map(f => <button key={f.label} className={filter === f.label ? 'filter active' : 'filter'} onClick={() => setFilter(f.label)}>{f.label} ({f.count})</button>)}</div><div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : filtered.length ? filtered.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onSelectBooking}/>) : <Empty/>}</div></>;
}


function paymentAmounts(job) {
  const total = Number(job.price || 0);
  const paid = Math.min(total, Math.max(0, Number(job.amountPaid || 0)));
  return { total, paid, remaining: Math.max(0, total - paid), status: paid <= 0 ? 'Unpaid' : paid >= total ? 'Paid' : 'Partially paid' };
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
        <span className="payment-row-main"><strong>{job.customer}</strong><small>{job.service} · {job.date}</small></span>
        <span className="payment-row-balance"><strong>${p.remaining.toFixed(2)} owed</strong><small>${p.paid.toFixed(2)} of ${p.total.toFixed(2)} paid</small></span>
        <span className={'payment-status ' + p.status.toLowerCase().replace(' ', '-')}>{p.status}</span><span className="calendar-open">Details ›</span>
      </button>; })}
    </div> : <Empty/>}
    <div className="section-head"><div><h2>Payment history</h2><p>Individual payments, including transferred historical balances.</p></div><span>{payments.length} entries</span></div>
    {loadingPayments ? <div className="empty">Loading payment history…</div> : payments.length ? <div className="payment-list">{payments.map(item => { const job = jobs.find(entry => entry.id === item.booking_id); return <div className="payment-row" key={item.id}><span className="payment-row-main"><strong>{job?.customer || 'Booking'}</strong><small>{job ? job.service + ' · ' : ''}{item.payment_date || 'Historical date not recorded'} · {item.payment_method}</small>{item.is_historical && <small>Opening balance transferred from previous records</small>}</span><span className="payment-row-balance"><strong>${Number(item.amount).toFixed(2)}</strong></span></div>; })}</div> : <div className="empty">No individual payments recorded yet.</div>}
  </>;
}
function BookingDetails({job, onBack, onStatus, onPayment, onMileage, onSaveExpense, expenses = [], tips = [], payments = [], onSaveTip, onComplete, onPropose}) {
  const [showCompletionMessage, setShowCompletionMessage] = useState(false);
  const [mileageInput, setMileageInput] = useState(String(job.businessMiles || 0));
  const [savingMileage, setSavingMileage] = useState(false);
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
  const [completionMessage, setCompletionMessage] = useState("Hi " + job.customer + ", thanks for choosing Dusty's Handy Services! Your " + job.service + " has been completed. Final total: $" + Number(job.price || 0).toFixed(2) + ". We appreciate your business and hope to help you again!");
  const pending = job.status === 'Needs approval';
  const awaiting = job.status === 'Awaiting customer approval';
  const amountPaid = Math.min(Number(job.price || 0), Math.max(0, Number(job.amountPaid || 0)));
  const remaining = Math.max(0, Number(job.price || 0) - amountPaid);
  const paymentLabel = amountPaid <= 0 ? 'Unpaid' : remaining <= 0 ? 'Paid' : 'Partially paid';
  const saveMileage = async () => {
    setSavingMileage(true);
    await onMileage(job.id, mileageInput);
    setSavingMileage(false);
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
    <button className="text-button back-to-bookings" onClick={onBack}>‹ Back to bookings</button>
    <PageHeading eyebrow="BOOKING DETAILS" title={job.customer || 'Customer booking'} desc={job.service}/>
    <div className="details-status-row"><span className={job.status === 'Completed' ? 'status completed' : job.status === 'Declined' ? 'status declined' : pending || awaiting ? 'status pending' : 'status approved'}>{job.status}</span>{job.proposalStatus && <span className="proposal-status">Revised offer: {job.proposalStatus === 'awaiting_customer' ? 'Waiting for customer response' : job.proposalStatus === 'accepted' ? 'Accepted by customer' : 'Declined by customer'}</span>}</div>
    <div className="details-grid">
      <section className="panel details-panel"><h3>Appointment</h3><p><b>Service</b><span>{job.service}</span></p><p><b>Date</b><span>{job.rawDate || job.date}</span></p><p><b>Time</b><span>{job.time}</span></p><p><b>Duration</b><span>{job.duration ? job.duration + ' hours' : 'Quote required'}</span></p><p><b>Price</b><span>{job.price ? '$' + Number(job.price).toFixed(2) : 'Quote required'}</span></p><p><b>Booking type</b><span>{job.type}</span></p></section>
      <section className="panel details-panel"><h3>Customer contact</h3><p><b>Name</b><span>{job.customer}</span></p><p><b>Phone</b><span>{job.phone || 'Not provided'}</span></p><p><b>Email</b><span>{job.email || 'Not provided'}</span></p><p><b>Job address</b><span>{job.address || 'Not provided'}</span></p><div className="details-contact-actions">{job.phone && <><a className="secondary" href={'tel:' + job.phone}><Phone size={15}/> Call</a><a className="secondary" href={'sms:' + job.phone}>Text</a></>}</div></section>
      <section className="panel details-panel"><h3>Business mileage</h3>
        <p><b>Recorded miles</b><strong>{Number(job.businessMiles || 0).toLocaleString('en-US', {maximumFractionDigits:2})} mi</strong></p>
        <label className="payment-input-label">Total round-trip business miles<input type="number" min="0" step="0.1" value={mileageInput} onFocus={event => { if (event.target.value === '0') setMileageInput(''); }} onChange={event => setMileageInput(event.target.value)} placeholder="Example: 24"/></label>
        <button className="primary payment-save" onClick={saveMileage} disabled={savingMileage}>{savingMileage ? 'Saving…' : 'Save mileage'}</button>
        <small className="payment-help">Enter the total miles driven for this job, including the trip there and back. You can update it later.</small>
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
    <div className="details-actions"><h3>Booking actions</h3><div className="details-action-buttons">{pending && <><button className="primary" onClick={() => onStatus(job.id,'Approved')}><Check size={16}/> Approve booking</button><button className="secondary" onClick={() => onStatus(job.id,'Declined')}><X size={16}/> Decline booking</button></>}{(pending || awaiting) && <button className="secondary" onClick={() => onPropose(job)}>Adjust &amp; Send revised offer</button>}{job.status === 'Approved' && !showCompletionMessage && <button className="primary" onClick={() => setShowCompletionMessage(true)}><Check size={16}/> Mark job completed</button>}</div>{showCompletionMessage && <div className="completion-message-panel"><h3>Thank the customer</h3><p>Review or personalize this text before opening Messages.</p><textarea rows="5" value={completionMessage} onChange={event => setCompletionMessage(event.target.value)}/><div className="details-action-buttons"><button className="secondary" onClick={() => setShowCompletionMessage(false)}>Cancel</button><button className="primary" onClick={() => onComplete(job.id, completionMessage)}><Check size={16}/> Mark completed &amp; open text</button></div><small>Messages will open with this text ready. You’ll review it and tap Send.</small></div>}</div>
  </div>;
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
        <span className="payment-row-main"><strong>{job.customer}</strong><small>{job.service} · {job.rawDate || job.date}</small></span>
        <span className="payment-row-balance"><strong>{formatMiles(Number(job.businessMiles || 0))} mi</strong><small>{job.address || 'Job address not listed'}</small></span>
        <span className="calendar-open">Details ›</span>
      </button>)}
    </div> : <div className="empty"><Route size={24}/><strong>No mileage recorded yet</strong><span>Open a booking, enter its round-trip miles, and save.</span></div>}
  </>;
}

function Services() {
  return <><PageHeading eyebrow="WHAT YOU OFFER" title="Your services" desc="A starting list of services for your customers."/><div className="service-grid">{services.map((s,i) => <div className="service-card" key={s.name}><div className="service-symbol"><Wrench size={19}/></div><div className="service-info"><h3>{s.name}</h3><p>{s.detail}</p><strong>{s.price}</strong><small className="service-typical">{s.typical}</small></div><span className={s.mode === 'Instant booking' ? 'service-mode instant' : 'service-mode'}>{s.mode}</span></div>)}</div><div className="info-box"><strong>Pricing includes the first hour.</strong><p>Each service starts at $75 for the first hour. Additional time is billed in 30-minute increments at $25 each ($50 per hour). Customers can request more time; you'll confirm the job scope before approval. For example, grill assembly commonly takes 1.5–3 hours, estimated at $100–$175.</p></div></>;
}

function SettingsPage() {
  return <><PageHeading eyebrow="BUSINESS PROFILE" title="Settings" desc="Your business details and scheduling preferences."/><div className="settings-card"><div className="settings-title"><div className="service-symbol"><Hammer/></div><div><h3>Dusty's Handy Services</h3><p>Business profile</p></div></div><div className="setting-line"><span><Mail size={16}/> Business email</span><b>DustysHandyServices@gmail.com</b></div><div className="setting-line"><span><MapPin size={16}/> Service area</span><b>Festus and surrounding areas, MO</b></div><div className="setting-line"><span><Clock3 size={16}/> Scheduling</span><b>Weekday split shifts · Weekends flexible</b></div></div><div className="info-box"><strong>Calendar connection not active yet.</strong><p>We'll work on connecting your iPhone Calendar after the booking flow is in place. This preview does not read or change your personal calendar.</p></div></>;
}


function ProposalModal({ job, onClose, onSend }) {
  const [date, setDate] = useState(job.rawDate || '');
  const [time, setTime] = useState(job.rawTime || '09:00');
  const [duration, setDuration] = useState(job.duration ? String(job.duration) : '1');
  const [price, setPrice] = useState(String(job.price || 75));
  const [notes, setNotes] = useState(job.notes || '');
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    await onSend({ date, time, duration, price, notes });
    setSaving(false);
  };
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <form className="modal" onSubmit={submit}>
      <div className="modal-head"><div><div className="eyebrow">REVISED BOOKING</div><h2>Adjust &amp; send</h2></div><button type="button" className="icon-button" onClick={onClose}><X/></button></div>
      <p>Update the details below. The customer will receive a text with a secure link to review the changes.</p>
      <label>Customer<input value={job.customer} readOnly/></label>
      <div className="form-grid"><label>New date<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label><label>New time<select required value={time} onChange={e=>setTime(e.target.value)}>{Array.from({length:96},(_,i)=>{const h=Math.floor(i/4),m=(i%4)*15,v=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;return <option key={v} value={v}>{new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</option>;})}</select></label></div>
      <div className="form-grid"><label>Duration<select value={duration} onChange={e=>setDuration(e.target.value)}>{Array.from({length:15},(_,i)=>(i+2)/2).map(hours=><option key={hours} value={hours}>{hours} {hours===1?'hour':'hours'}</option>)}<option value="quote">Quote required</option></select></label><label>Proposed price ($)<input type="number" min="0" step="0.01" required value={price} onChange={e=>setPrice(e.target.value)}/></label></div>
      <label>Job details<textarea rows="3" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Updated job details or notes"/></label>
      <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving?'Preparing text…':'Create proposal & text customer'}</button></div>
    </form>
  </div>;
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
  const [form, setForm] = useState({ customer: '', phone: '', email: '', service: 'Grill assembly', date: '', time: '', street: '', city: '', state: '', zip: '', duration: '1', notes: '' });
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
      service: form.service,
      booking_date: form.date,
      booking_time: form.time,
      address: [form.street.trim(), [form.city.trim(), form.state.trim(), form.zip.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', '),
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
      <form className={`customer-form${validationAttempted ? ' validation-attempted' : ''}`} onSubmit={submit} noValidate>
        <div className="customer-form-heading"><div><h2>Request an appointment</h2><p>Fill in the details below to get started.</p></div><span className="service-mode">Owner approval required</span></div>
        <label>What service do you need?<select value={form.service} onChange={e=>update('service',e.target.value)}>{services.map(s=><option key={s.name} value={s.name}>{s.name}</option>)}</select><small className="customer-typical">{services.find(s=>s.name === form.service)?.typical}</small></label>
        <div className="customer-grid"><label>Your name<input required value={form.customer} onChange={e=>update('customer',e.target.value)} placeholder="Full name"/></label><label>Phone number<input required type="tel" value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="Best number to reach you"/></label></div>
        <label>Email address <span className="optional">(optional)</span><input type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@example.com"/></label>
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
  const calendarData = proposal && proposal.duration !== 'quote' && Number(proposal.duration) > 0 ? (() => {
    const start = new Date(proposal.date + 'T' + String(proposal.time || '').slice(0, 5) + ':00');
    if (Number.isNaN(start.getTime())) return null;
    const end = new Date(start.getTime() + Number(proposal.duration) * 60 * 60 * 1000);
    const calendarDate = value => value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const details = [proposal.notes].filter(Boolean).join('\n\n');
    const title = proposal.service + " - Dusty's Handy Services";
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
      'UID:' + start.getTime() + '-' + encodeURIComponent(proposal.service || 'booking') + '@dustyshandyservices',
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

  useEffect(() => {
    let active = true;
    fetch(`${endpoint}?token=${encodeURIComponent(token)}`, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` } })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'This approval link is no longer available.');
        if (active) setProposal(result.proposal);
      })
      .catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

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
        if (answer !== 'accepted') setProposal(null);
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
      <div className="customer-hero"><div className="eyebrow">DUSTY'S HANDY SERVICES</div><h1>Review your updated booking.</h1><p>Please check the proposed details below and let us know if they work for you.</p></div>
      {loading ? <div className="customer-success">Loading your booking update…</div> : responded ? <div className="customer-success"><div className="success-icon"><Check size={25}/></div><h2>{message}</h2><p>{accepted ? 'Your revised booking is confirmed. Thank you for choosing Dusty\'s Handy Services!' : 'Dusty has been notified of your response. Thank you for getting back to us.'}</p>
        {accepted && proposal && <div className="proposal-review">
          <h3>Confirmed job details</h3>
          <p><strong>Service:</strong> {proposal.service}</p>
          <p><strong>Date:</strong> {new Date(`${proposal.date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p>
          <p><strong>Time:</strong> {formatBookingTime(proposal.time)}</p>
          <p><strong>Estimated duration:</strong> {proposal.duration === 'quote' ? 'Quote required' : `${proposal.duration} hours`}</p>
          <p><strong>Agreed price:</strong> ${Number(proposal.price).toFixed(2)}</p>
          {proposal.notes && <p><strong>Job details:</strong> {proposal.notes}</p>}
          {calendarData ? <div className="modal-actions calendar-actions"><a className="primary" href={calendarData.google} target="_blank" rel="noreferrer">Add to Google Calendar</a><button className="primary" type="button" onClick={downloadAppleCalendar}>Add to Apple Calendar</button></div> : <p className="customer-disclaimer">Dusty will confirm the scheduling details for this quote-required job.</p>}
          <p className="customer-disclaimer">You can take a screenshot of these details for your records.</p>
        </div>}
      </div> : proposal ? <div className="customer-success">
        <h2>{proposal.service}</h2>
        <div className="proposal-review"><p><strong>Date:</strong> {new Date(`${proposal.date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p><p><strong>Time:</strong> {formatBookingTime(proposal.time)}</p><p><strong>Estimated duration:</strong> {proposal.duration === 'quote' ? 'Quote required' : `${proposal.duration} hours`}</p><p><strong>Proposed price:</strong> ${Number(proposal.price).toFixed(2)}</p>{proposal.notes && <p><strong>Job details:</strong> {proposal.notes}</p>}</div>
        <p>Accepting confirms these revised booking details. If something does not work, you can decline with a reason or ask Dusty a question without declining.</p>
        {proposal.conversation?.length > 0 && <section className="proposal-review"><h3>Conversation</h3>{proposal.conversation.map((entry,index)=><p key={entry.id || index}><strong>{entry.sender === 'owner' ? 'Dusty' : 'You'} · {new Date(entry.created_at).toLocaleString()}</strong>{entry.reason && <><br/><strong>Reason:</strong> {entry.reason}</>}<br/>{entry.message}</p>)}</section>}
        {proposal.canRespond === false && <p className="customer-disclaimer">This proposal has already been answered. You can still review the conversation above.</p>}
        {message && <p className="customer-disclaimer" role="status">{message}</p>}
        {proposal.canRespond !== false && (!mode ? <div className="modal-actions">
          <button className="secondary" disabled={busy} onClick={()=>setMode('decline')}>Decline changes</button>
          <button className="secondary" disabled={busy} onClick={()=>setMode('contact')}>Request changes / Contact Dusty</button>
          <button className="primary" disabled={busy} onClick={()=>respond('accepted')}>{busy?'Sending…':'Accept changes'}</button>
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

const isRecoveryLink = window.location.hash.includes('type=recovery') || new URLSearchParams(window.location.search).get('type') === 'recovery' || new URLSearchParams(window.location.search).has('code');
const isProposalLink = new URLSearchParams(window.location.search).has('proposal');
createRoot(document.getElementById('root')).render(isRecoveryLink ? <PasswordRecovery/> : isProposalLink ? <CustomerProposal/> : window.location.search.includes('book') ? <CustomerBooking/> : <AuthGate/>);+Number(value||0).toFixed(2);
  const activeItems=items.filter(item=>item.active!==false);
  const inventoryValue=activeItems.reduce((sum,item)=>sum+Number(item.purchase_cost||0)*Number(item.quantity_on_hand||0),0);
  return <>
    <PageHeading eyebrow="PRODUCTS & STOCK" title="Inventory" desc="Keep track of items you may use on jobs or offer customers for purchase."/>
    <div className="payment-summary-grid">
      <div className="payment-summary-card"><span>Active products</span><strong>{activeItems.length}</strong><small>Items available to use or sell</small></div>
      <div className="payment-summary-card"><span>Stock on hand</span><strong>{activeItems.reduce((sum,item)=>sum+Number(item.quantity_on_hand||0),0).toLocaleString('en-US',{maximumFractionDigits:2})}</strong><small>Total quantity across products</small></div>
      <div className="payment-summary-card"><span>Inventory at cost</span><strong>{money(inventoryValue)}</strong><small>Quantity on hand × purchase cost</small></div>
    </div>
    <form className="panel expense-form" onSubmit={submit}>
      <div className="panel-title"><div><h3>{editingId?'Update inventory item':'Add an inventory item'}</h3><p>Add it once here, then we can make it selectable directly from a job.</p></div></div>
      <label>Product name<input required value={form.name} onChange={event=>update('name',event.target.value)} placeholder="Example: 16×25 furnace filter"/></label>
      <label>Description (optional)<input value={form.description} onChange={event=>update('description',event.target.value)} placeholder="Size, brand, notes, etc."/></label>
      <div className="form-grid">
        <label>What it costs you ($)<input type="number" min="0" step="0.01" value={form.purchase_cost} onChange={event=>update('purchase_cost',event.target.value)} placeholder="0.00"/></label>
        <label>Customer price ($)<input type="number" min="0" step="0.01" value={form.selling_price} onChange={event=>update('selling_price',event.target.value)} placeholder="0.00"/></label>
        <label>Quantity on hand<input type="number" min="0" step="0.01" required value={form.quantity_on_hand} onChange={event=>update('quantity_on_hand',event.target.value)}/></label>
        <label>Low-stock reminder at<input type="number" min="0" step="0.01" value={form.reorder_level} onChange={event=>update('reorder_level',event.target.value)} placeholder="0 = no reminder"/></label>
      </div>
      <div className="price-preview"><span>Estimated margin per item</span><strong>{money(Number(form.selling_price||0)-Number(form.purchase_cost||0))}</strong><small>Customer price minus your purchase cost. This is not counted as a tip.</small></div>
      <div className="modal-actions"><button className="primary" type="submit" disabled={saving}>{saving?'Saving…':editingId?'Save changes':<><Plus size={16}/> Add item</>}</button>{editingId&&<button className="secondary" type="button" onClick={()=>{setForm(blank);setEditingId(null);}}>Cancel</button>}</div>
    </form>
    <div className="section-head"><div><h2>Your products</h2><p>Update cost, customer price, or stock whenever you restock.</p></div><span>{activeItems.length} items</span></div>
    {loading?<div className="empty">Loading inventory…</div>:activeItems.length?<div className="payment-list">{activeItems.map(item=>{const low=Number(item.reorder_level||0)>0&&Number(item.quantity_on_hand||0)<=Number(item.reorder_level||0);return <div className="payment-row inventory-row" key={item.id}>
      <span className="payment-row-main"><strong>{item.name}</strong><small>{item.description||'No description'}</small><small>Cost {money(item.purchase_cost)} · Customer price {money(item.selling_price)} · Margin {money(Number(item.selling_price||0)-Number(item.purchase_cost||0))}</small></span>
      <span className="payment-row-balance"><strong>{Number(item.quantity_on_hand||0).toLocaleString('en-US',{maximumFractionDigits:2})} on hand</strong><small>{low?'Low stock — restock reminder':Number(item.reorder_level||0)>0?'Reminder at '+item.reorder_level:'No low-stock reminder'}</small></span>
      <button type="button" className="text-button" onClick={()=>edit(item)}>Edit</button>
    </div>;})}</div>:<div className="empty"><Package size={24}/><strong>No inventory items yet</strong><span>Add filters, power strips, supplies, or anything you plan to keep on hand.</span></div>}
  </>;
}

function PageHeading({eyebrow, title, desc, action}) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>;
}

function Dashboard({ jobs, pending, today, loading, onPage, onFilter, onView, onNew, onStatus, onAdjust, onPropose }) {
  const upcoming = jobs.slice(0, 4);
  return <>
    <PageHeading eyebrow="YOUR BUSINESS AT A GLANCE" title="Good to see you." desc="Here's what's happening with Dusty's Handy Services." action={<button className="primary" onClick={onNew}><Plus size={17}/> Add booking</button>}/>
    <div className="welcome-strip"><div className="welcome-icon"><Hammer size={22}/></div><div><strong>Let's get to work.</strong><span>Keep your jobs, schedule, and customers in one place.</span></div><span className="welcome-tag">BETA PREVIEW</span></div>
    <div className="needs-attention"><div><strong>Needs attention</strong><span>{pending + jobs.filter(j => j.proposalStatus === 'awaiting_customer').length} item(s) to review</span></div><button className="text-button" onClick={() => onFilter('Needs approval')}>Review new requests <ArrowUpRight size={15}/></button><button className="text-button" onClick={() => onFilter('Awaiting customer')}>Check revised offers <ArrowUpRight size={15}/></button></div>
    <div className="stats-grid">
      <Stat icon={CalendarCheck} label="Today's jobs" value={today} note="On your schedule" onClick={() => onFilter('Today')}/>
      <Stat icon={ClipboardList} label="Needs your approval" value={pending} note="Customer requests" alert={pending > 0} onClick={() => onFilter('Needs approval')}/>
      <Stat icon={Users} label="Total bookings" value={jobs.length} note="All appointments" onClick={() => onFilter('All')}/>
      <Stat icon={Clock3} label="Awaiting customer" value={jobs.filter(j => j.proposalStatus === 'awaiting_customer').length} note="Revised offers sent" onClick={() => onFilter('Awaiting customer')}/>
    </div>
    <div className="section-head"><div><h2>Upcoming bookings</h2><p>Your next scheduled work</p></div><button className="text-button" onClick={() => onPage('Bookings')}>View all <ArrowUpRight size={15}/></button></div>
    <div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : upcoming.length ? upcoming.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onView}/>) : <Empty/>}</div>
    <div className="bottom-grid"><div className="panel quick-panel"><div className="panel-title"><div><h3>Quick actions</h3><p>Common things you'll do</p></div></div><button className="quick-action" onClick={onNew}><span className="quick-icon"><Plus/></span><span><b>Create a booking</b><small>Add a customer appointment</small></span><ChevronRight/></button><button className="quick-action" onClick={() => onPage('Services')}><span className="quick-icon"><Wrench/></span><span><b>Manage services</b><small>Set what customers can book</small></span><ChevronRight/></button></div>
      <div className="panel hours-panel"><div className="panel-title"><div><h3>Working hours</h3><p>Your current weekly availability</p></div><Clock3 size={18}/></div><div className="hours-row"><span>Mon, Tue, Thu, Fri</span><b>9–2 · 5–10</b></div><div className="hours-row"><span>Wednesday</span><b>10–2 · 5–10</b></div><div className="hours-row"><span>Saturday & Sunday</span><b>Flexible</b></div><small className="muted">Calendar sync will be configured in a later step.</small></div></div>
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
  return <div className="job-row-wrap"><div className="job-row"><div className="date-tile"><CalendarDays size={17}/><span>{job.date}</span></div><div className="job-main"><strong>{job.service}</strong><span>{job.customer} · {job.time}{job.duration ? ` · ${job.duration} hr` : ''}</span><small><MapPin size={12}/>{job.address}</small>{job.notes && <small className="job-notes">Job details: {renderNotesWithLinks(job.notes)}</small>}{job.photoUrls?.length > 0 && <div className="job-photo-links">{job.photoUrls.map((url,index)=><a key={index} href={url} target="_blank" rel="noreferrer">View photo {index+1}</a>)}</div>}</div><div className="job-price">{job.price ? `$ ${job.price}` : 'Estimate'}{adjusted > 0 && <small className="adjusted-label">Final price</small>}</div><div className={job.status === 'Completed' ? 'status completed' : job.status === 'Declined' ? 'status declined' : pending || awaitingCustomer ? 'status pending' : 'status approved'}>{job.status}</div><div className="job-actions"><button className="adjust-link" onClick={() => onView(job.id)}>Details</button>{pending && <><button className="approve" onClick={() => onStatus(job.id, 'Approved')} title="Approve"><Check size={16}/></button><button className="decline" onClick={() => onStatus(job.id, 'Declined')} title="Decline"><X size={16}/></button></>}{(pending || awaitingCustomer) && <button className="adjust-link" onClick={() => onPropose(job)} title="Adjust booking and send to customer">Adjust &amp; Send</button>}</div></div>{job.proposalStatus && <div className="proposal-status">Revised offer: {job.proposalStatus === 'awaiting_customer' ? 'Waiting for customer response' : job.proposalStatus === 'accepted' ? 'Accepted by customer' : job.proposalStatus === 'declined' ? 'Declined by customer' : job.proposalStatus}</div>}{job.status === 'Approved' && originalPrice > 0 && <div className="adjustment-area">{adjusted > 0 && <div className="adjustment-summary">Original: ${originalPrice} · Adjustment: -${adjusted} · Final: ${job.price}{job.adjustmentReason ? ` · ${job.adjustmentReason}` : ''}</div>}<button className="adjust-link" onClick={() => setEditing(!editing)}>{adjusted > 0 ? 'Edit price adjustment' : 'Adjust final price / refund'}</button>{editing && <form className="adjust-form" onSubmit={submitAdjustment}><label>Adjustment amount<select value={amount} onChange={e=>setAmount(e.target.value)}><option value="25">30 minutes — $25</option><option value="50">1 hour — $50</option><option value="75">1.5 hours — $75</option><option value="custom">Custom amount</option></select></label>{amount === 'custom' && <label>Custom amount ($)<input type="number" min="0" max={originalPrice} step="0.01" value={customAmount} onChange={e=>setCustomAmount(e.target.value)} required/></label>}<label>Reason<input value={reason} onChange={e=>setReason(e.target.value)} required/></label><div className="adjust-preview">Original ${originalPrice} − adjustment ${Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))} = final ${originalPrice-Math.min(originalPrice, Math.max(0, Number(amount === 'custom' ? customAmount : amount)||0))}</div><div className="adjust-actions"><button type="button" className="secondary" onClick={()=>setEditing(false)}>Cancel</button><button type="submit" className="primary">Save adjustment</button></div><small>Records a price adjustment only. A real card refund requires payment processing to be connected.</small></form>}</div>}</div>;
}


function calendarDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calendarStatus(job) {
  if (job.status === 'Completed') return { label: 'Completed', className: 'completed' };
  if (job.status === 'Declined' || job.proposalStatus === 'declined') return { label: 'Declined', className: 'declined' };
  if (job.status === 'Awaiting customer approval' || job.proposalStatus === 'awaiting_customer') return { label: 'Awaiting customer', className: 'customer' };
  if (job.status === 'Needs approval') return { label: 'Needs approval', className: 'pending' };
  return { label: 'Approved', className: 'approved' };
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
    <PageHeading eyebrow="YOUR WORK SCHEDULE" title="Calendar" desc="Every booking, with a clear marker for its current stage."/>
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
          {dayJobs.length > 0 && <span className="calendar-day-count">{dayJobs.length} {dayJobs.length === 1 ? 'job' : 'jobs'}</span>}
          <span className="calendar-day-dots">{Array.from(new Set(dayJobs.map(job => calendarStatus(job).className))).slice(0, 5).map(status => <i key={status} className={`calendar-dot ${status}`}/>)}</span>
          {viewMode === 'week' && dayJobs.slice(0, 2).map(job => <span key={job.id} className={`calendar-week-job ${calendarStatus(job).className}`}>{job.time} · {job.customer}</span>)}
        </button>;
      })}
    </div>
    <section className="calendar-day-detail">
      <div className="calendar-day-heading"><div><div className="eyebrow">DAILY SCHEDULE</div><h2>{selected.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h2></div><span>{selectedJobs.length} {selectedJobs.length === 1 ? 'booking' : 'bookings'}</span></div>
      {loading ? <div className="empty">Loading your schedule…</div> : selectedJobs.length ? <div className="calendar-appointments">{selectedJobs.slice().sort((a,b) => String(a.rawTime || '').localeCompare(String(b.rawTime || ''))).map(job => {
        const stage = calendarStatus(job);
        return <button type="button" key={job.id} className="calendar-appointment" onClick={() => onView(job.id)}>
          <i className={`calendar-dot ${stage.className}`}/>
          <span className="calendar-appointment-main"><strong>{job.time} · {job.customer}</strong><small>{job.service}{job.address ? ` · ${job.address}` : ''}</small></span>
          <span className={`calendar-stage ${stage.className}`}>{stage.label}</span>
          <span className="calendar-open">Details ›</span>
        </button>;
      })}</div> : <div className="calendar-empty"><CalendarDays size={22}/><strong>No bookings on this date</strong><span>Choose another date to see its appointments.</span></div>}
    </section>
  </div>;
}

function Bookings({jobs, loading, initialFilter, selectedBookingId, onSelectBooking, onStatus, onPayment, onMileage, onSaveExpense, expenses, tips = [], payments = [], onSaveTip, onComplete, onNew, onAdjust, onPropose}) {
  const [filter, setFilter] = useState(initialFilter || 'All');
  useEffect(() => { if (initialFilter) setFilter(initialFilter); }, [initialFilter]);
  const filters = [
    { label: 'All', count: jobs.length, test: () => true },
    { label: 'Today', count: jobs.filter(j => j.date === 'Today').length, test: j => j.date === 'Today' },
    { label: 'Needs approval', count: jobs.filter(j => j.status === 'Needs approval').length, test: j => j.status === 'Needs approval' },
    { label: 'Awaiting customer', count: jobs.filter(j => j.proposalStatus === 'awaiting_customer').length, test: j => j.proposalStatus === 'awaiting_customer' },
    { label: 'Approved', count: jobs.filter(j => j.status === 'Approved').length, test: j => j.status === 'Approved' },
    { label: 'Declined', count: jobs.filter(j => j.status === 'Declined').length, test: j => j.status === 'Declined' },
    { label: 'Revised accepted', count: jobs.filter(j => j.proposalStatus === 'accepted').length, test: j => j.proposalStatus === 'accepted' },
    { label: 'Revised declined', count: jobs.filter(j => j.proposalStatus === 'declined').length, test: j => j.proposalStatus === 'declined' },
    { label: 'Completed', count: jobs.filter(j => j.status === 'Completed').length, test: j => j.status === 'Completed' }
  ];
  const activeFilter = filters.find(f => f.label === filter) || filters[0];
  const filtered = jobs.filter(activeFilter.test);
  const selectedJob = jobs.find(job => job.id === selectedBookingId);
  if (selectedJob) return <BookingDetails job={selectedJob} onBack={() => onSelectBooking(null)} onStatus={onStatus} onPayment={onPayment} onMileage={onMileage} onSaveExpense={onSaveExpense} expenses={expenses} tips={tips} payments={payments} onSaveTip={onSaveTip} onComplete={onComplete} onPropose={onPropose}/>;
  return <><PageHeading eyebrow="SCHEDULE & CUSTOMER REQUESTS" title="Bookings" desc="Review requests and keep track of upcoming jobs." action={<button className="primary" onClick={onNew}><Plus size={17}/> New booking</button>}/><div className="filters">{filters.map(f => <button key={f.label} className={filter === f.label ? 'filter active' : 'filter'} onClick={() => setFilter(f.label)}>{f.label} ({f.count})</button>)}</div><div className="job-list">{loading ? <div className="empty">Loading bookings…</div> : filtered.length ? filtered.map(job => <JobRow key={job.id} job={job} onStatus={onStatus} onAdjust={onAdjust} onPropose={onPropose} onView={onSelectBooking}/>) : <Empty/>}</div></>;
}


function paymentAmounts(job) {
  const total = Number(job.price || 0);
  const paid = Math.min(total, Math.max(0, Number(job.amountPaid || 0)));
  return { total, paid, remaining: Math.max(0, total - paid), status: paid <= 0 ? 'Unpaid' : paid >= total ? 'Paid' : 'Partially paid' };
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
        <span className="payment-row-main"><strong>{job.customer}</strong><small>{job.service} · {job.date}</small></span>
        <span className="payment-row-balance"><strong>${p.remaining.toFixed(2)} owed</strong><small>${p.paid.toFixed(2)} of ${p.total.toFixed(2)} paid</small></span>
        <span className={'payment-status ' + p.status.toLowerCase().replace(' ', '-')}>{p.status}</span><span className="calendar-open">Details ›</span>
      </button>; })}
    </div> : <Empty/>}
    <div className="section-head"><div><h2>Payment history</h2><p>Individual payments, including transferred historical balances.</p></div><span>{payments.length} entries</span></div>
    {loadingPayments ? <div className="empty">Loading payment history…</div> : payments.length ? <div className="payment-list">{payments.map(item => { const job = jobs.find(entry => entry.id === item.booking_id); return <div className="payment-row" key={item.id}><span className="payment-row-main"><strong>{job?.customer || 'Booking'}</strong><small>{job ? job.service + ' · ' : ''}{item.payment_date || 'Historical date not recorded'} · {item.payment_method}</small>{item.is_historical && <small>Opening balance transferred from previous records</small>}</span><span className="payment-row-balance"><strong>${Number(item.amount).toFixed(2)}</strong></span></div>; })}</div> : <div className="empty">No individual payments recorded yet.</div>}
  </>;
}
function BookingDetails({job, onBack, onStatus, onPayment, onMileage, onSaveExpense, expenses = [], tips = [], payments = [], onSaveTip, onComplete, onPropose}) {
  const [showCompletionMessage, setShowCompletionMessage] = useState(false);
  const [mileageInput, setMileageInput] = useState(String(job.businessMiles || 0));
  const [savingMileage, setSavingMileage] = useState(false);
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
  const [completionMessage, setCompletionMessage] = useState("Hi " + job.customer + ", thanks for choosing Dusty's Handy Services! Your " + job.service + " has been completed. Final total: $" + Number(job.price || 0).toFixed(2) + ". We appreciate your business and hope to help you again!");
  const pending = job.status === 'Needs approval';
  const awaiting = job.status === 'Awaiting customer approval';
  const amountPaid = Math.min(Number(job.price || 0), Math.max(0, Number(job.amountPaid || 0)));
  const remaining = Math.max(0, Number(job.price || 0) - amountPaid);
  const paymentLabel = amountPaid <= 0 ? 'Unpaid' : remaining <= 0 ? 'Paid' : 'Partially paid';
  const saveMileage = async () => {
    setSavingMileage(true);
    await onMileage(job.id, mileageInput);
    setSavingMileage(false);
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
    <button className="text-button back-to-bookings" onClick={onBack}>‹ Back to bookings</button>
    <PageHeading eyebrow="BOOKING DETAILS" title={job.customer || 'Customer booking'} desc={job.service}/>
    <div className="details-status-row"><span className={job.status === 'Completed' ? 'status completed' : job.status === 'Declined' ? 'status declined' : pending || awaiting ? 'status pending' : 'status approved'}>{job.status}</span>{job.proposalStatus && <span className="proposal-status">Revised offer: {job.proposalStatus === 'awaiting_customer' ? 'Waiting for customer response' : job.proposalStatus === 'accepted' ? 'Accepted by customer' : 'Declined by customer'}</span>}</div>
    <div className="details-grid">
      <section className="panel details-panel"><h3>Appointment</h3><p><b>Service</b><span>{job.service}</span></p><p><b>Date</b><span>{job.rawDate || job.date}</span></p><p><b>Time</b><span>{job.time}</span></p><p><b>Duration</b><span>{job.duration ? job.duration + ' hours' : 'Quote required'}</span></p><p><b>Price</b><span>{job.price ? '$' + Number(job.price).toFixed(2) : 'Quote required'}</span></p><p><b>Booking type</b><span>{job.type}</span></p></section>
      <section className="panel details-panel"><h3>Customer contact</h3><p><b>Name</b><span>{job.customer}</span></p><p><b>Phone</b><span>{job.phone || 'Not provided'}</span></p><p><b>Email</b><span>{job.email || 'Not provided'}</span></p><p><b>Job address</b><span>{job.address || 'Not provided'}</span></p><div className="details-contact-actions">{job.phone && <><a className="secondary" href={'tel:' + job.phone}><Phone size={15}/> Call</a><a className="secondary" href={'sms:' + job.phone}>Text</a></>}</div></section>
      <section className="panel details-panel"><h3>Business mileage</h3>
        <p><b>Recorded miles</b><strong>{Number(job.businessMiles || 0).toLocaleString('en-US', {maximumFractionDigits:2})} mi</strong></p>
        <label className="payment-input-label">Total round-trip business miles<input type="number" min="0" step="0.1" value={mileageInput} onFocus={event => { if (event.target.value === '0') setMileageInput(''); }} onChange={event => setMileageInput(event.target.value)} placeholder="Example: 24"/></label>
        <button className="primary payment-save" onClick={saveMileage} disabled={savingMileage}>{savingMileage ? 'Saving…' : 'Save mileage'}</button>
        <small className="payment-help">Enter the total miles driven for this job, including the trip there and back. You can update it later.</small>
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
    <div className="details-actions"><h3>Booking actions</h3><div className="details-action-buttons">{pending && <><button className="primary" onClick={() => onStatus(job.id,'Approved')}><Check size={16}/> Approve booking</button><button className="secondary" onClick={() => onStatus(job.id,'Declined')}><X size={16}/> Decline booking</button></>}{(pending || awaiting) && <button className="secondary" onClick={() => onPropose(job)}>Adjust &amp; Send revised offer</button>}{job.status === 'Approved' && !showCompletionMessage && <button className="primary" onClick={() => setShowCompletionMessage(true)}><Check size={16}/> Mark job completed</button>}</div>{showCompletionMessage && <div className="completion-message-panel"><h3>Thank the customer</h3><p>Review or personalize this text before opening Messages.</p><textarea rows="5" value={completionMessage} onChange={event => setCompletionMessage(event.target.value)}/><div className="details-action-buttons"><button className="secondary" onClick={() => setShowCompletionMessage(false)}>Cancel</button><button className="primary" onClick={() => onComplete(job.id, completionMessage)}><Check size={16}/> Mark completed &amp; open text</button></div><small>Messages will open with this text ready. You’ll review it and tap Send.</small></div>}</div>
  </div>;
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
        <span className="payment-row-main"><strong>{job.customer}</strong><small>{job.service} · {job.rawDate || job.date}</small></span>
        <span className="payment-row-balance"><strong>{formatMiles(Number(job.businessMiles || 0))} mi</strong><small>{job.address || 'Job address not listed'}</small></span>
        <span className="calendar-open">Details ›</span>
      </button>)}
    </div> : <div className="empty"><Route size={24}/><strong>No mileage recorded yet</strong><span>Open a booking, enter its round-trip miles, and save.</span></div>}
  </>;
}

function Services() {
  return <><PageHeading eyebrow="WHAT YOU OFFER" title="Your services" desc="A starting list of services for your customers."/><div className="service-grid">{services.map((s,i) => <div className="service-card" key={s.name}><div className="service-symbol"><Wrench size={19}/></div><div className="service-info"><h3>{s.name}</h3><p>{s.detail}</p><strong>{s.price}</strong><small className="service-typical">{s.typical}</small></div><span className={s.mode === 'Instant booking' ? 'service-mode instant' : 'service-mode'}>{s.mode}</span></div>)}</div><div className="info-box"><strong>Pricing includes the first hour.</strong><p>Each service starts at $75 for the first hour. Additional time is billed in 30-minute increments at $25 each ($50 per hour). Customers can request more time; you'll confirm the job scope before approval. For example, grill assembly commonly takes 1.5–3 hours, estimated at $100–$175.</p></div></>;
}

function SettingsPage() {
  return <><PageHeading eyebrow="BUSINESS PROFILE" title="Settings" desc="Your business details and scheduling preferences."/><div className="settings-card"><div className="settings-title"><div className="service-symbol"><Hammer/></div><div><h3>Dusty's Handy Services</h3><p>Business profile</p></div></div><div className="setting-line"><span><Mail size={16}/> Business email</span><b>DustysHandyServices@gmail.com</b></div><div className="setting-line"><span><MapPin size={16}/> Service area</span><b>Festus and surrounding areas, MO</b></div><div className="setting-line"><span><Clock3 size={16}/> Scheduling</span><b>Weekday split shifts · Weekends flexible</b></div></div><div className="info-box"><strong>Calendar connection not active yet.</strong><p>We'll work on connecting your iPhone Calendar after the booking flow is in place. This preview does not read or change your personal calendar.</p></div></>;
}


function ProposalModal({ job, onClose, onSend }) {
  const [date, setDate] = useState(job.rawDate || '');
  const [time, setTime] = useState(job.rawTime || '09:00');
  const [duration, setDuration] = useState(job.duration ? String(job.duration) : '1');
  const [price, setPrice] = useState(String(job.price || 75));
  const [notes, setNotes] = useState(job.notes || '');
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    await onSend({ date, time, duration, price, notes });
    setSaving(false);
  };
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <form className="modal" onSubmit={submit}>
      <div className="modal-head"><div><div className="eyebrow">REVISED BOOKING</div><h2>Adjust &amp; send</h2></div><button type="button" className="icon-button" onClick={onClose}><X/></button></div>
      <p>Update the details below. The customer will receive a text with a secure link to review the changes.</p>
      <label>Customer<input value={job.customer} readOnly/></label>
      <div className="form-grid"><label>New date<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label><label>New time<select required value={time} onChange={e=>setTime(e.target.value)}>{Array.from({length:96},(_,i)=>{const h=Math.floor(i/4),m=(i%4)*15,v=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;return <option key={v} value={v}>{new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</option>;})}</select></label></div>
      <div className="form-grid"><label>Duration<select value={duration} onChange={e=>setDuration(e.target.value)}>{Array.from({length:15},(_,i)=>(i+2)/2).map(hours=><option key={hours} value={hours}>{hours} {hours===1?'hour':'hours'}</option>)}<option value="quote">Quote required</option></select></label><label>Proposed price ($)<input type="number" min="0" step="0.01" required value={price} onChange={e=>setPrice(e.target.value)}/></label></div>
      <label>Job details<textarea rows="3" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Updated job details or notes"/></label>
      <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving?'Preparing text…':'Create proposal & text customer'}</button></div>
    </form>
  </div>;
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
  const [form, setForm] = useState({ customer: '', phone: '', email: '', service: 'Grill assembly', date: '', time: '', street: '', city: '', state: '', zip: '', duration: '1', notes: '' });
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
      service: form.service,
      booking_date: form.date,
      booking_time: form.time,
      address: [form.street.trim(), [form.city.trim(), form.state.trim(), form.zip.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', '),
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
      <form className={`customer-form${validationAttempted ? ' validation-attempted' : ''}`} onSubmit={submit} noValidate>
        <div className="customer-form-heading"><div><h2>Request an appointment</h2><p>Fill in the details below to get started.</p></div><span className="service-mode">Owner approval required</span></div>
        <label>What service do you need?<select value={form.service} onChange={e=>update('service',e.target.value)}>{services.map(s=><option key={s.name} value={s.name}>{s.name}</option>)}</select><small className="customer-typical">{services.find(s=>s.name === form.service)?.typical}</small></label>
        <div className="customer-grid"><label>Your name<input required value={form.customer} onChange={e=>update('customer',e.target.value)} placeholder="Full name"/></label><label>Phone number<input required type="tel" value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="Best number to reach you"/></label></div>
        <label>Email address <span className="optional">(optional)</span><input type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@example.com"/></label>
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
  const calendarData = proposal && proposal.duration !== 'quote' && Number(proposal.duration) > 0 ? (() => {
    const start = new Date(proposal.date + 'T' + String(proposal.time || '').slice(0, 5) + ':00');
    if (Number.isNaN(start.getTime())) return null;
    const end = new Date(start.getTime() + Number(proposal.duration) * 60 * 60 * 1000);
    const calendarDate = value => value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const details = [proposal.notes].filter(Boolean).join('\n\n');
    const title = proposal.service + " - Dusty's Handy Services";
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
      'UID:' + start.getTime() + '-' + encodeURIComponent(proposal.service || 'booking') + '@dustyshandyservices',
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

  useEffect(() => {
    let active = true;
    fetch(`${endpoint}?token=${encodeURIComponent(token)}`, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` } })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'This approval link is no longer available.');
        if (active) setProposal(result.proposal);
      })
      .catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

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
        if (answer !== 'accepted') setProposal(null);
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
      <div className="customer-hero"><div className="eyebrow">DUSTY'S HANDY SERVICES</div><h1>Review your updated booking.</h1><p>Please check the proposed details below and let us know if they work for you.</p></div>
      {loading ? <div className="customer-success">Loading your booking update…</div> : responded ? <div className="customer-success"><div className="success-icon"><Check size={25}/></div><h2>{message}</h2><p>{accepted ? 'Your revised booking is confirmed. Thank you for choosing Dusty\'s Handy Services!' : 'Dusty has been notified of your response. Thank you for getting back to us.'}</p>
        {accepted && proposal && <div className="proposal-review">
          <h3>Confirmed job details</h3>
          <p><strong>Service:</strong> {proposal.service}</p>
          <p><strong>Date:</strong> {new Date(`${proposal.date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p>
          <p><strong>Time:</strong> {formatBookingTime(proposal.time)}</p>
          <p><strong>Estimated duration:</strong> {proposal.duration === 'quote' ? 'Quote required' : `${proposal.duration} hours`}</p>
          <p><strong>Agreed price:</strong> ${Number(proposal.price).toFixed(2)}</p>
          {proposal.notes && <p><strong>Job details:</strong> {proposal.notes}</p>}
          {calendarData ? <div className="modal-actions calendar-actions"><a className="primary" href={calendarData.google} target="_blank" rel="noreferrer">Add to Google Calendar</a><button className="primary" type="button" onClick={downloadAppleCalendar}>Add to Apple Calendar</button></div> : <p className="customer-disclaimer">Dusty will confirm the scheduling details for this quote-required job.</p>}
          <p className="customer-disclaimer">You can take a screenshot of these details for your records.</p>
        </div>}
      </div> : proposal ? <div className="customer-success">
        <h2>{proposal.service}</h2>
        <div className="proposal-review"><p><strong>Date:</strong> {new Date(`${proposal.date}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p><p><strong>Time:</strong> {formatBookingTime(proposal.time)}</p><p><strong>Estimated duration:</strong> {proposal.duration === 'quote' ? 'Quote required' : `${proposal.duration} hours`}</p><p><strong>Proposed price:</strong> ${Number(proposal.price).toFixed(2)}</p>{proposal.notes && <p><strong>Job details:</strong> {proposal.notes}</p>}</div>
        <p>Accepting confirms these revised booking details. If something does not work, you can decline with a reason or ask Dusty a question without declining.</p>
        {proposal.conversation?.length > 0 && <section className="proposal-review"><h3>Conversation</h3>{proposal.conversation.map((entry,index)=><p key={entry.id || index}><strong>{entry.sender === 'owner' ? 'Dusty' : 'You'} · {new Date(entry.created_at).toLocaleString()}</strong>{entry.reason && <><br/><strong>Reason:</strong> {entry.reason}</>}<br/>{entry.message}</p>)}</section>}
        {proposal.canRespond === false && <p className="customer-disclaimer">This proposal has already been answered. You can still review the conversation above.</p>}
        {message && <p className="customer-disclaimer" role="status">{message}</p>}
        {proposal.canRespond !== false && (!mode ? <div className="modal-actions">
          <button className="secondary" disabled={busy} onClick={()=>setMode('decline')}>Decline changes</button>
          <button className="secondary" disabled={busy} onClick={()=>setMode('contact')}>Request changes / Contact Dusty</button>
          <button className="primary" disabled={busy} onClick={()=>respond('accepted')}>{busy?'Sending…':'Accept changes'}</button>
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

const isRecoveryLink = window.location.hash.includes('type=recovery') || new URLSearchParams(window.location.search).get('type') === 'recovery' || new URLSearchParams(window.location.search).has('code');
const isProposalLink = new URLSearchParams(window.location.search).has('proposal');
createRoot(document.getElementById('root')).render(isRecoveryLink ? <PasswordRecovery/> : isProposalLink ? <CustomerProposal/> : window.location.search.includes('book') ? <CustomerBooking/> : <AuthGate/>);