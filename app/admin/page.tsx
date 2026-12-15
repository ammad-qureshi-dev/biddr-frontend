"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/lib/toast-context";
import { adminApi, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AppConfiguration, EnvironmentType, FeatureFlag } from "@/lib/types";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardHeader } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input, Textarea } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { Segmented } from "../components/ui/Segmented";
import { StatusPill } from "../components/ui/StatusPill";
import { Switch } from "../components/ui/Switch";

const ENVIRONMENTS: { value: EnvironmentType; label: string }[] = [
  { value: "DEVELOPMENT", label: "Development" },
  { value: "PRODUCTION", label: "Production" },
];

const envLabel = (env: EnvironmentType | undefined) => ENVIRONMENTS.find((e) => e.value === env)?.label ?? "";

/** The environment of the backend this build talks to: local dev → DEVELOPMENT, deployed → PRODUCTION. */
const DEFAULT_ENVIRONMENT: EnvironmentType =
  process.env.NODE_ENV === "production" ? "PRODUCTION" : "DEVELOPMENT";

function errorText(err: unknown) {
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
}

function ErrorCallout({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{message}</p>;
}

function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-fg">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--color-fg)]"
      />
      {children}
    </label>
  );
}

const iconButtonClass =
  "flex h-11 w-11 items-center justify-center rounded-[10px] text-muted hover:bg-subtle hover:text-fg";

function CardMessage({ children }: { children: React.ReactNode }) {
  return <p className="border-t border-line px-5 py-5 text-sm text-muted">{children}</p>;
}

/** Fetches the rows for one environment and refetches when it changes. */
function useEnvironmentRows<T>(environment: EnvironmentType, fetcher: (env: EnvironmentType) => Promise<T[]>) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setRows(null);
    setError(null);
    try {
      setRows(await fetcher(environment));
    } catch (err) {
      setError(errorText(err));
    }
  }, [environment, fetcher]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on environment change
    reload();
  }, [reload]);

  return { rows, setRows, error, reload };
}

// -- shared delete confirm ---------------------------------------------------------

function DeleteModal({
  name,
  kind,
  onDelete,
  onClose,
  onDeleted,
}: {
  name: string | null;
  kind: "flag" | "config value";
  onDelete: (name: string) => Promise<void>;
  onClose: () => void;
  onDeleted: (name: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function close() {
    setError(null);
    onClose();
  }

  async function confirm() {
    if (!name) return;
    setBusy(true);
    setError(null);
    try {
      await onDelete(name);
      onDeleted(name);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={name !== null} onClose={close} title={`Delete ${name ?? ""}?`}>
      <p className="text-sm text-muted">
        This removes the {kind} from every environment. The backend goes back to its built-in value.
      </p>
      <div className="mt-4 flex flex-col gap-4">
        <ErrorCallout message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="button" icon={Trash2} onClick={confirm} disabled={busy}>
            {busy ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// -- feature flags ---------------------------------------------------------------

function CreateFlagModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const [enabled, setEnabled] = useState<Record<EnvironmentType, boolean>>({ DEVELOPMENT: false, PRODUCTION: false });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function close() {
    setName("");
    setEnabled({ DEVELOPMENT: false, PRODUCTION: false });
    setError(null);
    onClose();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError("Enter a name.");
    setBusy(true);
    setError(null);
    try {
      await adminApi.createFeatureFlag({ name: trimmed, enabledByEnvironment: enabled });
      onCreated(trimmed);
      close();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={close} title="Add feature flag">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input
          id="flag-name"
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="send-notifications"
          hint="Created for every environment. Start it with frontend. to use it in this app (anyone can read those)."
          autoComplete="off"
          autoFocus
        />
        <div className="flex flex-col">
          {ENVIRONMENTS.map((env) => (
            <Checkbox
              key={env.value}
              checked={enabled[env.value]}
              onChange={(on) => setEnabled((prev) => ({ ...prev, [env.value]: on }))}
            >
              On in {env.label}
            </Checkbox>
          ))}
        </div>
        <ErrorCallout message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Adding…" : "Add flag"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function FeatureFlagsCard({ environment }: { environment: EnvironmentType }) {
  const { showToast } = useToast();
  const { rows: flags, setRows: setFlags, error, reload } = useEnvironmentRows(environment, adminApi.listFeatureFlags);
  const [pending, setPending] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function update(flag: FeatureFlag, change: { enabled?: boolean; active?: boolean }, message: string) {
    setPending(flag.name);
    try {
      const saved = await adminApi.updateFeatureFlag(flag.name, flag.environmentType, change);
      setFlags((prev) => prev?.map((f) => (f.name === saved.name ? saved : f)) ?? prev);
      showToast(message);
    } catch (err) {
      showToast(errorText(err), "error");
    } finally {
      setPending(null);
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Feature flags"
        className="px-5 pb-4 pt-5"
        actions={
          <Button icon={Plus} size="sm" variant="secondary" onClick={() => setCreating(true)}>
            Add flag
          </Button>
        }
      />
      {error ? (
        <div className="border-t border-line px-5 py-5">
          <ErrorCallout message={error} />
        </div>
      ) : flags === null ? (
        <CardMessage>Loading…</CardMessage>
      ) : flags.length === 0 ? (
        <CardMessage>No flags for {envLabel(environment)}. The backend is using its built-in settings.</CardMessage>
      ) : (
        <div className="relative overflow-x-auto border-t border-line">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="px-5 py-3 font-normal">Name</th>
                <th className="px-3 py-3 font-normal">Status</th>
                <th className="px-3 py-3 font-normal">Updated</th>
                <th className="px-3 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {flags.map((flag) => {
                const busy = pending === flag.name;
                return (
                  <tr key={flag.name} className="border-b border-line last:border-b-0">
                    <td className="px-5 py-2 font-medium text-fg">{flag.name}</td>
                    <td className="px-3 py-2">
                      {flag.active ? (
                        <StatusPill label={flag.enabled ? "On" : "Off"} tone={flag.enabled ? "success" : "neutral"} />
                      ) : (
                        <StatusPill label="Retired" tone="neutral" />
                      )}
                    </td>
                    <td className="tabular-ticker whitespace-nowrap px-3 py-2 text-muted">
                      {formatDateTime(flag.updatedAt)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="tertiary"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            update(
                              flag,
                              { active: !flag.active },
                              `${flag.name} ${flag.active ? "retired" : "reactivated"} in ${envLabel(flag.environmentType)}`,
                            )
                          }
                          title={
                            flag.active
                              ? "A retired flag reads as off and can't be switched"
                              : "Make this flag switchable again"
                          }
                        >
                          {flag.active ? "Retire" : "Reactivate"}
                        </Button>
                        <Switch
                          checked={flag.active && flag.enabled}
                          onChange={(next) =>
                            update(
                              flag,
                              { enabled: next },
                              `${flag.name} is now ${next ? "on" : "off"} in ${envLabel(flag.environmentType)}`,
                            )
                          }
                          label={`${flag.name} in ${envLabel(flag.environmentType)}`}
                          disabled={!flag.active || busy}
                          title={flag.active ? undefined : "Reactivate this flag to switch it"}
                        />
                        <button
                          type="button"
                          onClick={() => setDeleting(flag.name)}
                          aria-label={`Delete ${flag.name}`}
                          title="Delete"
                          className={iconButtonClass}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CreateFlagModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(name) => {
          showToast(`Added ${name}`);
          reload();
        }}
      />
      <DeleteModal
        name={deleting}
        kind="flag"
        onDelete={adminApi.deleteFeatureFlag}
        onClose={() => setDeleting(null)}
        onDeleted={(name) => {
          setDeleting(null);
          setFlags((prev) => prev?.filter((f) => f.name !== name) ?? prev);
          showToast(`Deleted ${name}`);
        }}
      />
    </Card>
  );
}

// -- configuration ---------------------------------------------------------------

function CreateConfigModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [perEnv, setPerEnv] = useState(false);
  const [envValues, setEnvValues] = useState<Record<EnvironmentType, string>>({ DEVELOPMENT: "", PRODUCTION: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function close() {
    setName("");
    setValue("");
    setPerEnv(false);
    setEnvValues({ DEVELOPMENT: "", PRODUCTION: "" });
    setError(null);
    onClose();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError("Enter a name.");
    setBusy(true);
    setError(null);
    try {
      await adminApi.createConfig(
        perEnv ? { name: trimmed, configsByEnvironment: envValues } : { name: trimmed, config: value },
      );
      onCreated(trimmed);
      close();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={close} title="Add config value">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input
          id="config-name"
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="token-expiry.password-reset"
          hint="Same name as the backend property it overrides, or frontend.<name> for this app (anyone can read those, so no secrets)."
          autoComplete="off"
          autoFocus
        />
        {perEnv ? (
          ENVIRONMENTS.map((env) => (
            <Textarea
              key={env.value}
              id={`config-value-${env.value}`}
              label={env.label}
              value={envValues[env.value]}
              onChange={(e) => setEnvValues((prev) => ({ ...prev, [env.value]: e.target.value }))}
            />
          ))
        ) : (
          <Textarea
            id="config-value"
            label="Value"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            hint="Used in every environment."
          />
        )}
        <Checkbox checked={perEnv} onChange={setPerEnv}>
          Different value per environment
        </Checkbox>
        <ErrorCallout message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Adding…" : "Add value"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditConfigModal({
  row,
  onClose,
  onSaved,
}: {
  row: AppConfiguration | null;
  onClose: () => void;
  onSaved: (row: AppConfiguration) => void;
}) {
  const [value, setValue] = useState(row?.config ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [prevRow, setPrevRow] = useState(row);
  if (row !== prevRow) {
    setPrevRow(row);
    setValue(row?.config ?? "");
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!row) return;
    setBusy(true);
    setError(null);
    try {
      onSaved(await adminApi.updateConfig(row.name, row.environmentType, value));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={row !== null} onClose={onClose} title={`Edit ${row?.name ?? ""}`}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Textarea
          id="edit-config-value"
          label="Value"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          hint={`Changes ${envLabel(row?.environmentType)} only.`}
          autoFocus
        />
        <ErrorCallout message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || value === row?.config}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ConfigCard({ environment }: { environment: EnvironmentType }) {
  const { showToast } = useToast();
  const { rows, setRows, error, reload } = useEnvironmentRows(environment, adminApi.listConfigs);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AppConfiguration | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Configuration"
        className="px-5 pb-4 pt-5"
        actions={
          <Button icon={Plus} size="sm" variant="secondary" onClick={() => setCreating(true)}>
            Add value
          </Button>
        }
      />

      {error ? (
        <div className="border-t border-line px-5 py-5">
          <ErrorCallout message={error} />
        </div>
      ) : rows === null ? (
        <CardMessage>Loading…</CardMessage>
      ) : rows.length === 0 ? (
        <CardMessage>No values for {envLabel(environment)}. The backend is using its built-in settings.</CardMessage>
      ) : (
        <div className="relative overflow-x-auto border-t border-line">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="px-5 py-3 font-normal">Name</th>
                <th className="px-3 py-3 font-normal">Value</th>
                <th className="px-3 py-3 font-normal">Updated</th>
                <th className="w-24 px-3 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name} className="border-b border-line last:border-b-0">
                  <td className="px-5 py-2 font-medium text-fg">{row.name}</td>
                  <td className="max-w-[320px] px-3 py-2">
                    <span className="block truncate text-fg" title={row.config}>
                      {row.config || <span className="text-faint">(empty)</span>}
                    </span>
                  </td>
                  <td className="tabular-ticker whitespace-nowrap px-3 py-2 text-muted">
                    {formatDateTime(row.updatedAt)}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setEditing(row)}
                        aria-label={`Edit ${row.name}`}
                        title="Edit"
                        className={iconButtonClass}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(row.name)}
                        aria-label={`Delete ${row.name}`}
                        title="Delete"
                        className={iconButtonClass}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CreateConfigModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(name) => {
          showToast(`Added ${name}`);
          reload();
        }}
      />
      <EditConfigModal
        row={editing}
        onClose={() => setEditing(null)}
        onSaved={(saved) => {
          setEditing(null);
          setRows((prev) => prev?.map((r) => (r.name === saved.name ? saved : r)) ?? prev);
          showToast(`Saved ${saved.name}`);
        }}
      />
      <DeleteModal
        name={deleting}
        kind="config value"
        onDelete={adminApi.deleteConfig}
        onClose={() => setDeleting(null)}
        onDeleted={(name) => {
          setDeleting(null);
          setRows((prev) => prev?.filter((r) => r.name !== name) ?? prev);
          showToast(`Deleted ${name}`);
        }}
      />
    </Card>
  );
}

export default function AdminPage() {
  const { isAdmin, loading } = useAuth();
  const router = useRouter();
  const [environment, setEnvironment] = useState<EnvironmentType>(DEFAULT_ENVIRONMENT);

  // The layout already redirects non-admins on load; this covers signing out while on the page.
  useEffect(() => {
    if (!loading && !isAdmin) router.replace("/");
  }, [loading, isAdmin, router]);

  if (loading || !isAdmin) return null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Admin" description="Feature flags and configuration values." />
      <Segmented options={ENVIRONMENTS} value={environment} onChange={setEnvironment} label="Environment" />
      <FeatureFlagsCard environment={environment} />
      <ConfigCard environment={environment} />
    </div>
  );
}
