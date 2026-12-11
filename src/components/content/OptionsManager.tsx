"use client";
import clsx from "clsx";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/components/AppContext";
import { Sheet, SheetButton } from "@/components/ui/Sheet";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { Segmented, Spinner } from "@/components/ui/primitives";
import { friendlyError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ContentOption } from "@/lib/types";

const COLORS = ["#FF2D55", "#FF3B30", "#FF9500", "#FFCC00", "#34C759", "#30B0C7", "#007AFF", "#5856D6", "#AF52DE", "#8E8E93"];
const EMOJIS = {
  categoria: ["🎬", "🖼️", "⏱️", "🎠", "🎥", "🔴", "📣", "🎙️", "📝", "🎉", "🛍️", "🤝", "📊", "💡", "🎁", "🥃"],
  red: ["📸", "🎵", "📘", "💼", "▶️", "🐦", "💬", "🌐", "📌", "🧵"],
};
type Kind = "categoria" | "red";
const LABEL: Record<Kind, { one: string; the: string }> = {
  categoria: { one: "categoría", the: "la categoría" },
  red: { one: "red", the: "la red" },
};

interface Draft {
  id?: string;
  name: string;
  emoji: string;
  color: string;
}

export function OptionsManager({
  open,
  onClose,
  options,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  options: ContentOption[];
  onChanged: () => void;
}) {
  const { team } = useApp();
  const confirm = useConfirm();
  const toast = useToast();
  const [kind, setKind] = useState<Kind>("categoria");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const list = options.filter((o) => o.kind === kind);
  const L = LABEL[kind];

  const startNew = () => setDraft({ name: "", emoji: EMOJIS[kind][0], color: COLORS[list.length % COLORS.length] });

  const save = async () => {
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) return;
    const sb = supabaseBrowser();

    if (!draft.id) {
      const ok = await confirm({
        title: `¿Crear ${L.the} «${name}»?`,
        message: `${draft.emoji} ${name}`,
        confirmLabel: "Crear",
        secondTitle: "Confirma la creación",
        secondMessage: `Se agregará ${L.the} «${name}» para todo el equipo.`,
        secondConfirmLabel: "Sí, crear",
      });
      if (!ok) return;
      setBusy(true);
      const { error } = await sb.from("content_options").insert({
        team_id: team.id,
        kind,
        name,
        emoji: draft.emoji.trim() || "✨",
        color: draft.color,
        sort: (list.at(-1)?.sort ?? 0) + 1,
      });
      setBusy(false);
      if (error) return toast(friendlyError(error), "error");
      toast(`${L.one[0].toUpperCase() + L.one.slice(1)} creada`);
    } else {
      setBusy(true);
      const { error } = await sb
        .from("content_options")
        .update({ name, emoji: draft.emoji.trim() || "✨", color: draft.color })
        .eq("id", draft.id);
      setBusy(false);
      if (error) return toast(friendlyError(error), "error");
      toast("Cambios guardados");
    }
    setDraft(null);
    onChanged();
  };

  const remove = async (o: ContentOption) => {
    const ok = await confirm({
      title: `¿Eliminar ${L.the} «${o.name}»?`,
      message: "Los contenidos que la usan quedarán sin esta etiqueta.",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("content_options").delete().eq("id", o.id);
    setBusy(false);
    if (error) return toast(friendlyError(error), "error");
    toast("Eliminada");
    onChanged();
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        setDraft(null);
        onClose();
      }}
      title="Categorías y redes"
      right={
        <SheetButton
          bold
          onClick={() => {
            setDraft(null);
            onClose();
          }}
        >
          Listo
        </SheetButton>
      }
    >
      <Segmented
        className="mb-4"
        value={kind}
        onChange={(k) => {
          setKind(k);
          setDraft(null);
        }}
        options={[
          { value: "categoria", label: "Categorías" },
          { value: "red", label: "Redes sociales" },
        ]}
      />

      <div className="card mb-4 divide-y divide-line/10 overflow-hidden">
        {list.length === 0 && <p className="px-4 py-6 text-center text-[15px] text-muted">Aún no hay {kind === "red" ? "redes" : "categorías"}.</p>}
        {list.map((o) =>
          draft?.id === o.id ? (
            <Editor key={o.id} kind={kind} draft={draft} setDraft={setDraft} onSave={save} onCancel={() => setDraft(null)} busy={busy} />
          ) : (
            <div key={o.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[19px]" style={{ background: `${o.color}26` }}>
                {o.emoji}
              </span>
              <span className="flex-1 text-[16px] font-medium">{o.name}</span>
              <span className="h-3 w-3 rounded-full" style={{ background: o.color }} />
              <button
                onClick={() => setDraft({ id: o.id, name: o.name, emoji: o.emoji, color: o.color })}
                className="rounded-full p-2 text-accent transition hover:bg-accent/10"
                aria-label={`Editar ${o.name}`}
              >
                <Pencil size={18} />
              </button>
              <button onClick={() => remove(o)} className="rounded-full p-2 text-ios-red transition hover:bg-ios-red/10" aria-label={`Eliminar ${o.name}`}>
                <Trash2 size={18} />
              </button>
            </div>
          ),
        )}
      </div>

      {draft && !draft.id ? (
        <div className="card overflow-hidden">
          <Editor kind={kind} draft={draft} setDraft={setDraft} onSave={save} onCancel={() => setDraft(null)} busy={busy} isNew />
        </div>
      ) : (
        !draft && (
          <button onClick={startNew} className="card flex w-full items-center justify-center gap-2 py-3.5 text-[16px] font-semibold text-accent transition active:bg-fill/10">
            <Plus size={20} /> Nueva {L.one}
          </button>
        )
      )}
      <p className="mt-3 px-1 text-[13px] text-muted">Crear y eliminar piden doble confirmación para evitar errores.</p>
    </Sheet>
  );
}

function Editor({
  kind,
  draft,
  setDraft,
  onSave,
  onCancel,
  busy,
  isNew,
}: {
  kind: Kind;
  draft: Draft;
  setDraft: (d: Draft) => void;
  onSave: () => void;
  onCancel: () => void;
  busy: boolean;
  isNew?: boolean;
}) {
  return (
    <div className="space-y-3 bg-accent/5 p-4 animate-fade">
      <div className="flex gap-2">
        <input
          className="input w-16 text-center text-[22px]"
          value={draft.emoji}
          onChange={(e) => setDraft({ ...draft, emoji: e.target.value.slice(0, 8) })}
          aria-label="Emoji"
        />
        <input
          className="input flex-1"
          placeholder={kind === "red" ? "Ej: TikTok" : "Ej: Lanzamiento"}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          maxLength={40}
          autoFocus
          onKeyDown={(e) => e.key === "Enter" && onSave()}
        />
      </div>
      <div className="no-scrollbar flex gap-1 overflow-x-auto">
        {EMOJIS[kind].map((em) => (
          <button
            key={em}
            onClick={() => setDraft({ ...draft, emoji: em })}
            className={clsx("h-9 w-9 shrink-0 rounded-lg text-[19px] transition", draft.emoji === em ? "bg-accent/20" : "hover:bg-fill/15")}
          >
            {em}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => setDraft({ ...draft, color: c })}
            className="flex h-8 w-8 items-center justify-center rounded-full text-white transition active:scale-90"
            style={{ background: c }}
            aria-label={`Color ${c}`}
          >
            {draft.color === c && <Check size={16} strokeWidth={3} />}
          </button>
        ))}
      </div>
      <div className="flex gap-2 pt-1">
        <button className="btn-gray flex-1" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button className="btn-primary flex-1" onClick={onSave} disabled={busy || !draft.name.trim()}>
          {busy ? <Spinner /> : isNew ? "Crear" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
