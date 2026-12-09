import React, { useEffect, useState, useCallback } from 'react'
import {
  CreditCard,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  Plug,
  Save,
} from 'lucide-react'
import paymentsService from '../services/paymentsService'


const DASHBOARD_HELP = {
  paystack: {
    keys: 'Paystack Dashboard → Settings → API Keys & Webhooks',
    webhook: 'Paste the webhook URL into the same Paystack page.',
  },
  flutterwave: {
    keys: 'Flutterwave Dashboard → Settings → API Keys',
    webhook: 'Paste the webhook URL and the same secret hash into Settings → Webhooks.',
  },
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 cursor-pointer ${
        checked ? 'bg-[#0B1F3A]' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  )
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-[#334155] mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[#64748B] mt-1">{hint}</span>}
    </label>
  )
}

const inputClass =
  'w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:bg-white transition-colors'

function SecretInput({ value, onChange, placeholder, label }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="new-password"
        name={`secret-${label.replace(/\W+/g, '-').toLowerCase()}`}
        data-lpignore="true"
        data-1p-ignore="true"
        spellCheck={false}
        aria-label={label}
        className={`${inputClass} pr-10 font-mono`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-1 top-1 h-8 w-8 flex items-center justify-center text-slate-400 hover:text-[#0B1F3A] cursor-pointer"
        aria-label={show ? 'Hide' : 'Show'}
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  )
}

function CopyField({ label, value }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <div>
      <span className="block text-[11px] font-semibold text-[#64748B] mb-1">{label}</span>
      <div className="flex items-center gap-2">
        <code className="flex-1 min-w-0 truncate text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-[#334155]">
          {value}
        </code>
        <button
          type="button"
          onClick={copy}
          className="h-8 w-8 shrink-0 flex items-center justify-center rounded-lg border border-slate-200 text-[#64748B] hover:text-[#0B1F3A] hover:border-[#0B1F3A] cursor-pointer"
          aria-label={`Copy ${label}`}
        >
          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Gateway card                                                        */
/* ------------------------------------------------------------------ */

function GatewayCard({ gateway, onSaved, notify }) {
  const [enabled, setEnabled] = useState(gateway.enabled)
  const [publicKey, setPublicKey] = useState(gateway.publicKey || '')
  const [secretKey, setSecretKey] = useState('')
  const [webhookSecret, setWebhookSecret] = useState('')
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [error, setError] = useState(null)

  // Keep the form in step when the saved data changes (after a save or reload)
  useEffect(() => {
    setEnabled(gateway.enabled)
    setPublicKey(gateway.publicKey || '')
    setSecretKey('')
    setWebhookSecret('')
  }, [gateway])

  const dirty =
    enabled !== gateway.enabled || publicKey !== (gateway.publicKey || '') || secretKey !== '' || webhookSecret !== ''

  const save = async () => {
    setError(null)
    setSaving(true)
    try {
      const data = await paymentsService.updateGateway(gateway.provider, { enabled, publicKey, secretKey, webhookSecret })
      onSaved(data)
      notify(`${gateway.label} saved`)
    } catch (err) {
      setError(err.message || 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  const test = async () => {
    setError(null)
    setTesting(true)
    try {
      const res = await paymentsService.testGateway(gateway.provider, secretKey)
      notify(res.message || `${gateway.label} connection works`)
    } catch (err) {
      setError(err.message || 'Connection failed')
    } finally {
      setTesting(false)
    }
  }

  const badge = !gateway.secretKeySet
    ? { text: 'Not set up', cls: 'bg-slate-100 text-slate-600' }
    : !gateway.enabled
      ? { text: 'Off', cls: 'bg-slate-100 text-slate-600' }
      : gateway.mode === 'live'
        ? { text: 'Live', cls: 'bg-emerald-100 text-emerald-700' }
        : { text: 'Test mode', cls: 'bg-amber-100 text-amber-700' }

  const help = DASHBOARD_HELP[gateway.provider]

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B1F3A] flex items-center justify-center">
            <CreditCard className="w-5 h-5 text-[#FED255]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-[#0F172A]">{gateway.label}</h2>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badge.cls}`}>{badge.text}</span>
            </div>
            <p className="text-xs text-[#64748B]">{gateway.description}</p>
          </div>
        </div>
        <Toggle checked={enabled} onChange={setEnabled} label={`Turn ${gateway.label} on or off`} />
      </div>

      {gateway.source === 'env' && (
        <p className="mt-4 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Currently using the keys from the API's <code>.env</code> file. Save here to manage them from the admin instead.
        </p>
      )}

      <div className="mt-5 space-y-4">
        <Field label="Public key">
          <input
            value={publicKey}
            onChange={(e) => setPublicKey(e.target.value)}
            placeholder={gateway.provider === 'paystack' ? 'pk_test_… or pk_live_…' : 'FLWPUBK_TEST-… or FLWPUBK-…'}
            className={`${inputClass} font-mono`}
            spellCheck={false}
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
          />
        </Field>

        <Field
          label="Secret key"
          hint={gateway.secretKeySet ? `Saved (${gateway.secretKeyHint}). Leave blank to keep it.` : `Find it in ${help.keys}.`}
        >
          <SecretInput
            value={secretKey}
            onChange={setSecretKey}
            label={`${gateway.label} secret key`}
            placeholder={gateway.secretKeySet ? 'Enter a new key to replace it' : gateway.provider === 'paystack' ? 'sk_test_… or sk_live_…' : 'FLWSECK_TEST-… or FLWSECK-…'}
          />
        </Field>

        {gateway.needsWebhookSecret && (
          <Field
            label="Webhook secret hash"
            hint={gateway.webhookSecretSet ? 'Saved. Leave blank to keep it.' : 'Make up a long random value and enter the same one in Flutterwave.'}
          >
            <SecretInput
              value={webhookSecret}
              onChange={setWebhookSecret}
              label="Flutterwave webhook secret hash"
              placeholder={gateway.webhookSecretSet ? 'Enter a new hash to replace it' : 'e.g. a 32-character random string'}
            />
          </Field>
        )}

        <div className="pt-1 space-y-3">
          <CopyField label="Webhook URL" value={gateway.webhookUrl} />
          <p className="text-[11px] text-[#64748B] -mt-1">{help.webhook}</p>
        </div>
      </div>

      {error && (
        <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
          <span>{error}</span>
        </p>
      )}

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={test}
          disabled={testing || (!secretKey && !gateway.secretKeySet)}
          className="h-9 px-3.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B1F3A] hover:border-[#0B1F3A] disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
        >
          {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plug className="w-3.5 h-3.5" />}
          Test connection
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty}
          className="h-9 px-4 rounded-lg bg-[#0B1F3A] text-xs font-bold text-white hover:bg-[#183153] disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Save
        </button>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function PaymentSettingsView() {
  const [config, setConfig] = useState(null)
  const [canManage, setCanManage] = useState(true)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)

  const notify = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const loadConfig = useCallback(async () => {
    try {
      setConfig(await paymentsService.getGateways())
    } catch (err) {
      if (err.status === 403) setCanManage(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadConfig()
  }, [loadConfig])

  return (
    <div className="space-y-6 max-w-6xl">
      {toast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-xl text-xs font-semibold">
          <Check className="w-4 h-4 text-[#FED255]" />
          <span>{toast}</span>
        </div>
      )}

      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Payment Settings</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Connect the gateways guests use to pay when they book in the app.</p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#64748B]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading payment settings…
        </div>
      ) : canManage && config ? (
        <>
          {!config.publicApiUrlSet && (
            <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
              <span>
                The webhook links below use the address you opened the admin with. For live payments, set{' '}
                <code className="font-semibold">PUBLIC_API_URL</code> in the API's <code>.env</code> to the API's public https address.
              </span>
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-5">
            {config.gateways.map((g) => (
              <GatewayCard key={g.provider} gateway={g} onSaved={setConfig} notify={notify} />
            ))}
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Secret keys are stored encrypted and are never shown again after saving.
          </p>
        </>
      ) : (
        <p className="text-sm text-[#64748B] bg-white rounded-2xl border border-slate-200 p-5">
          Only admins can change payment settings.
        </p>
      )}
    </div>
  )
}
