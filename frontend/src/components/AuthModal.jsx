/**
 * src/components/AuthModal.jsx
 * ----------------------------------------------------
 * Lively Split Kitchen Modal for Passwordless Mobile OTP Login & Registration.
 * Left pane: Looping home-kitchen packing video (/auth-kitchen.mp4).
 * Right pane: Phone entry -> 4-digit OTP verification -> JWT session storage.
 */

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Loader2, ShieldCheck, X } from 'lucide-react';
import { sendOtp, verifyOtp } from '../services/api';
import '../styles/authModal.css';

export default function AuthModal({ isOpen, onClose, onLoginSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [devOtp, setDevOtp] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const otpRefs = useRef([]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (resendTimer <= 0) return undefined;
    const id = window.setTimeout(() => setResendTimer((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendTimer]);

  if (!isOpen) return null;

  const cleanPhone = phone.replace(/\D/g, '').slice(0, 10);

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg('');

    if (cleanPhone.length !== 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await sendOtp(cleanPhone);
      setDevOtp(data.otp ? String(data.otp) : '');
      setOtpDigits(['', '', '', '']);
      setStep('otp');
      setResendTimer(30);
      window.setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDigitChange = (idx, value) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 4).split('');
      const next = ['', '', '', ''].map((_, i) => pasted[i] || '');
      setOtpDigits(next);
      const focusIdx = Math.min(pasted.length, 3);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[idx] = cleaned;
    setOtpDigits(next);
    if (cleaned && idx < 3) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const code = otpDigits.join('');

    if (code.length !== 4) {
      setErrorMsg('Please enter the 4-digit OTP sent to your mobile.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await verifyOtp({
        phone: cleanPhone,
        otp: code,
        name: name.trim(),
      });
      onLoginSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
  };

  const autoFillDevOtp = () => {
    if (devOtp.length !== 4) return;
    setOtpDigits(devOtp.split(''));
    otpRefs.current[3]?.focus();
  };

  return (
    <div
      className="auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="auth-card">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="auth-close-btn"
        >
          <X className="w-4 h-4" />
        </button>

        {/* LEFT PANEL: Lively Home-Kitchen Packing Video */}
        <div className="auth-kitchen-pane">
          <video
            src="/auth-kitchen.mp4"
            autoPlay
            muted
            loop
            playsInline
            className="auth-kitchen-video"
          />
          <div className="auth-kitchen-scrim" />

          <div className="auth-kitchen-badge">
            <span className="auth-kitchen-dot" />
            <span>Vijayawada Kitchen • Live Packing</span>
          </div>

          <div className="auth-kitchen-copy">
            <h3 className="auth-kitchen-title">
              Warm homemade meals, packed fresh for your slot.
            </h3>
            <p className="auth-kitchen-sub">
              Cooked in small batches after pre-order so PG residents &amp; working pros get
              healthy Andhra food with zero kitchen waste.
            </p>
            <div className="auth-kitchen-pills">
              <span className="auth-kitchen-pill">No Passwords</span>
              <span className="auth-kitchen-pill">PG &amp; Office Drops</span>
              <span className="auth-kitchen-pill">Zero Wastage</span>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Phone OTP Login / Register Form */}
        <div className="auth-form-pane">
          <div>
            {step === 'phone' && (
              <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  data-active={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className="auth-tab-btn"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  data-active={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className="auth-tab-btn"
                >
                  New Account
                </button>
              </div>
            )}

            <h2 id="auth-modal-title" className="auth-heading">
              {step === 'otp'
                ? 'Verify your mobile'
                : mode === 'register'
                  ? 'Join the HomeFood table'
                  : 'Welcome back'}
            </h2>
            <p className="auth-subheading">
              {step === 'otp'
                ? `Enter the 4-digit OTP sent to +91 ${cleanPhone}`
                : 'Quick 4-digit OTP sign in — no password to remember.'}
            </p>

            {errorMsg && <div className="auth-error-banner">{errorMsg}</div>}

            {step === 'phone' ? (
              <form onSubmit={handleSendOtp}>
                {mode === 'register' && (
                  <div className="auth-field-group">
                    <label htmlFor="auth-name-input" className="auth-label">
                      Your Name
                    </label>
                    <input
                      id="auth-name-input"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Ravi Kumar"
                      className="auth-input"
                      autoComplete="name"
                    />
                  </div>
                )}

                <div className="auth-field-group">
                  <label htmlFor="auth-phone-input" className="auth-label">
                    Mobile Number
                  </label>
                  <div className="auth-phone-wrap">
                    <span className="auth-phone-prefix">+91</span>
                    <input
                      id="auth-phone-input"
                      type="tel"
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit mobile number"
                      className="auth-phone-input"
                      autoComplete="tel-national"
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || cleanPhone.length !== 10}
                  className="auth-submit-btn mt-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending OTP...
                    </>
                  ) : (
                    <>
                      Get 4-Digit OTP
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp}>
                {devOtp && (
                  <div className="auth-dev-otp">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Flame className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      Test OTP: <strong className="tracking-widest">{devOtp}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={autoFillDevOtp}
                      className="auth-dev-fill-btn"
                    >
                      Auto-fill
                    </button>
                  </div>
                )}

                <label className="auth-label">Enter 4-Digit OTP</label>
                <div className="auth-otp-grid">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      aria-label={`OTP digit ${idx + 1}`}
                      className="auth-otp-box"
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || otpDigits.join('').length !== 4}
                  className="auth-submit-btn mt-4"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Verify &amp; Enter Kitchen
                    </>
                  )}
                </button>

                <div className="auth-meta-row">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('phone');
                      setErrorMsg('');
                    }}
                    className="auth-link-btn"
                  >
                    Change number
                  </button>

                  <button
                    type="button"
                    disabled={resendTimer > 0 || isSubmitting}
                    onClick={() => handleSendOtp()}
                    className="auth-link-btn"
                  >
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="auth-footer-note">
            <ShieldCheck className="w-4 h-4 text-sage-600 shrink-0" />
            <span>
              Your mobile number is only used for delivery slot alerts &amp; PG drop
              coordination.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

