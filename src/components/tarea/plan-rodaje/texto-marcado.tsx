"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type Ref } from "react";

import { alternarRango, recorrerRangos, type Marca, type Rango } from "@/lib/marcas";
import { ajustarResaltado, desmarcarNegrita, marcarTexto, partirNegrita } from "@/lib/negrita";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

/** `alternar` marca o desmarca lo que está elegido; false = no hay nada elegido en este texto. */
export type TextoMarcadoRef = { alternar: (marca: Marca) => boolean };

/** Lo que hay en el texto: las letras (sin signos) y dónde va cada marca. */
type Leido = { texto: string; negritas: Rango[]; resaltados: Rango[] };

const escapar = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** El texto guardado (con signos) como HTML: sólo texto, <br>, <strong> y <mark>. */
function aHtml(valor: string): string {
  const runs = partirNegrita(valor);
  const html = runs
    .map((t) => {
      let h = escapar(t.texto).replace(/\n/g, "<br>");
      if (t.resaltado) h = `<mark>${h}</mark>`;
      return t.fuerte ? `<strong>${h}</strong>` : h;
    })
    .join("");
  // Un <br> al final de un bloque no se ve: hace falta otro para que el último renglón vacío exista.
  return runs.map((r) => r.texto).join("").endsWith("\n") ? `${html}<br>` : html;
}

const estaMarcado = (n: Node, raiz: Node, marca: Marca): boolean => {
  for (let p = n.parentNode; p && p !== raiz; p = p.parentNode) {
    if (!(p instanceof HTMLElement)) continue;
    const tag = p.tagName;
    // El navegador a veces cambia la etiqueta por un <span style> al juntar renglones.
    if (marca === "negrita" && (tag === "STRONG" || tag === "B" || /^(bold|[6-9]00)$/.test(p.style.fontWeight))) return true;
    if (marca === "resaltado" && (tag === "MARK" || p.style.backgroundColor !== "")) return true;
  }
  return false;
};

/** Lo que hay en pantalla, de vuelta a texto y rangos. `entero` = es el campo completo (no un pedazo). */
function leerDom(raiz: Node, entero: boolean): Leido {
  let texto = "";
  const negritas: Rango[] = [];
  const resaltados: Rango[] = [];
  const andar = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const s = n.nodeValue ?? "";
      if (!s) return;
      const r = { start: texto.length, end: texto.length + s.length };
      if (estaMarcado(n, raiz, "negrita")) negritas.push(r);
      if (estaMarcado(n, raiz, "resaltado")) resaltados.push({ ...r });
      texto += s;
    } else if (n.nodeName === "BR") {
      texto += "\n";
    } else {
      if (n !== raiz && (n.nodeName === "DIV" || n.nodeName === "P") && texto && !texto.endsWith("\n")) texto += "\n";
      n.childNodes.forEach(andar);
    }
  };
  andar(raiz);
  if (entero) {
    // La última hoja de verdad: un texto vacío que deja el navegador al final no cuenta.
    const hojas: Node[] = [];
    const juntar = (n: Node) => {
      if (n.nodeName === "BR" || (n.nodeType === Node.TEXT_NODE && n.nodeValue)) hojas.push(n);
      else n.childNodes.forEach(juntar);
    };
    juntar(raiz);
    if (hojas[hojas.length - 1]?.nodeName === "BR") texto = texto.slice(0, -1);
  }
  const dentro = (rs: Rango[]) => rs.filter((r) => r.start < texto.length).map((r) => ({ start: r.start, end: Math.min(r.end, texto.length) }));
  return { texto, negritas: dentro(negritas), resaltados: dentro(resaltados) };
}

/** En qué letra del texto cae un punto de la selección. */
function indice(raiz: HTMLElement, nodo: Node, offset: number): number {
  const r = document.createRange();
  r.setStart(raiz, 0);
  r.setEnd(nodo, offset);
  return leerDom(r.cloneContents(), false).texto.length;
}

/** El punto del DOM donde cae la letra `k`. */
function punto(raiz: HTMLElement, k: number): [Node, number] {
  let visto = 0;
  const hojas: Node[] = [];
  const juntar = (n: Node) => (n.nodeType === Node.TEXT_NODE || n.nodeName === "BR" ? hojas.push(n) : n.childNodes.forEach(juntar));
  juntar(raiz);
  for (const h of hojas) {
    const largo = h.nodeType === Node.TEXT_NODE ? (h.nodeValue ?? "").length : 1;
    if (h.nodeType === Node.TEXT_NODE && k <= visto + largo) return [h, k - visto];
    if (h.nodeName === "BR" && k === visto) return [h.parentNode!, Array.prototype.indexOf.call(h.parentNode!.childNodes, h)];
    visto += largo;
  }
  return [raiz, raiz.childNodes.length];
}

function elegir(raiz: HTMLElement, a: number, b: number) {
  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  r.setStart(...punto(raiz, a));
  r.setEnd(...punto(raiz, b));
  sel.removeAllRanges();
  sel.addRange(r);
}

/** Dónde está la selección, si está toda dentro de este texto. */
function seleccion(raiz: HTMLElement): { a: number; b: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const r = sel.getRangeAt(0);
  if (!raiz.contains(r.startContainer) || !raiz.contains(r.endContainer)) return null;
  return { a: indice(raiz, r.startContainer, r.startOffset), b: indice(raiz, r.endContainer, r.endOffset) };
}

/**
 * Un texto del plan donde se pueden marcar palabras con negrita y resaltado (C5: las dos en la
 * acción y en el comentario). Lo que se ve es lo que sale en el PDF; se guarda como texto con
 * signos (`**` y `==`, la misma regla que el resto de Greenlight, ver lib/negrita).
 * El navegador escribe directo en el <div>; React sólo lo vuelve a pintar cuando el valor llega de fuera.
 */
export function TextoMarcado({
  ref,
  etiqueta,
  valor,
  max,
  placeholder,
  alCambiar,
  enfocar = false,
  alEnfocar,
  alSalir,
  className,
}: {
  ref?: Ref<TextoMarcadoRef>;
  etiqueta: string;
  valor: string;
  max: number;
  placeholder: string;
  alCambiar: (v: string) => void;
  enfocar?: boolean;
  alEnfocar?: () => void;
  alSalir?: () => void;
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  // El HTML del primer render (también en el servidor). Después manda el DOM: React no lo vuelve a tocar.
  const [inicial] = useState(() => ({ __html: aHtml(valor) }));
  const ultimo = useRef(valor);

  const pintar = (v: string) => {
    if (el.current) el.current.innerHTML = aHtml(v);
  };

  // Llegó otro valor de fuera (deshacer, revisión de diálogos): se pinta. Lo que uno mismo escribe, no.
  useLayoutEffect(() => {
    if (valor === ultimo.current) return;
    ultimo.current = valor;
    pintar(valor);
  }, [valor]);

  useEffect(() => {
    if (enfocar) el.current?.focus();
    // Sólo al aparecer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const avisar = (v: string) => {
    ultimo.current = v;
    alCambiar(v);
  };

  /** Deja el DOM y el valor con el texto y sus marcas, y el cursor de `a` a `b`. */
  const poner = ({ texto, negritas, resaltados }: Leido, a: number, b: number) => {
    const raiz = el.current;
    if (!raiz) return;
    const v = marcarTexto(texto, negritas, resaltados);
    if (v.length > max) {
      toast.error("Ese texto ya no cabe: es demasiado largo.");
      return;
    }
    pintar(v);
    // Signos escritos a mano («**así**») se vuelven marca al repintar y el texto se acorta: el cursor se recorre.
    const largo = desmarcarNegrita(v).texto.length;
    const menos = texto.length - largo;
    elegir(raiz, Math.max(0, Math.min(a - menos, largo)), Math.max(0, Math.min(b - menos, largo)));
    avisar(v);
  };

  const alternar = (marca: Marca): boolean => {
    const raiz = el.current;
    const s = raiz && seleccion(raiz);
    if (!raiz || !s || s.a === s.b) return false;
    const leido = leerDom(raiz, true);
    let a = Math.min(s.a, s.b);
    let b = Math.max(s.a, s.b);
    if (marca === "negrita") {
      poner({ ...leido, negritas: alternarRango(leido.negritas, a, b, leido.texto.length) }, a, b);
      return true;
    }
    // El resaltado va en palabras completas: lo elegido se estira a la palabra entera.
    const r = ajustarResaltado(leido.texto, a, b);
    if (!r) return false;
    ({ start: a, end: b } = r);
    poner({ ...leido, resaltados: alternarRango(leido.resaltados, a, b, leido.texto.length) }, a, b);
    return true;
  };
  useImperativeHandle(ref, () => ({ alternar }));

  const alEscribir = () => {
    const raiz = el.current;
    if (!raiz) return;
    const { texto, negritas, resaltados } = leerDom(raiz, true);
    // Vacío de verdad (sin el <br> que deja el navegador): así vuelve a salir el texto de ayuda.
    if (!texto) raiz.replaceChildren();
    const v = marcarTexto(texto, negritas, resaltados);
    if (v.length > max) {
      // Como el tope de una caja normal: lo que no cabe no entra (el servidor tampoco lo guardaría).
      pintar(ultimo.current);
      elegir(raiz, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
      toast.error("Ese texto ya no cabe: es demasiado largo.");
      return;
    }
    avisar(v);
  };

  /** Cambia lo elegido por `nuevo` (pegar, o el salto de renglón). Lo que no cabe en `max` no entra. */
  const insertar = (nuevo: string) => {
    const raiz = el.current;
    const s = raiz && seleccion(raiz);
    if (!raiz || !s) return;
    const a = Math.min(s.a, s.b);
    const b = Math.max(s.a, s.b);
    const actual = leerDom(raiz, true);
    // El tope cuenta el texto CON sus signos, igual que el servidor.
    const usado = marcarTexto(actual.texto, actual.negritas, actual.resaltados).length - (b - a);
    const cabe = nuevo.slice(0, Math.max(0, max - usado));
    if (!cabe && a === b) return;
    poner(
      {
        texto: actual.texto.slice(0, a) + cabe + actual.texto.slice(b),
        negritas: recorrerRangos(actual.negritas, a, b, cabe.length),
        resaltados: recorrerRangos(actual.resaltados, a, b, cabe.length),
      },
      a + cabe.length,
      a + cabe.length,
    );
  };

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    // Escribiendo un acento o con un teclado de composición, Enter es del teclado.
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") {
      // El salto lo pone este código: cada navegador lo escribe distinto (<div>, <br> o un "\n" de más).
      e.preventDefault();
      insertar("\n");
      return;
    }
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "b" || k === "i" || k === "u") {
      // El formato del navegador (cursiva, subrayado) no se guarda: no se deja poner.
      e.preventDefault();
      if (k === "b") alternar("negrita");
    }
  };

  const alPegar = (e: ClipboardEvent<HTMLDivElement>) => {
    // Sólo el texto: lo pegado de Docs o Word traería su propio formato.
    e.preventDefault();
    insertar(e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"));
  };

  return (
    <div
      ref={el}
      role="textbox"
      aria-multiline="true"
      aria-label={etiqueta}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      dangerouslySetInnerHTML={inicial}
      onInput={alEscribir}
      onKeyDown={alTeclear}
      onPaste={alPegar}
      onDrop={(e) => e.preventDefault()}
      onFocus={alEnfocar}
      onBlur={alSalir}
      className={cn(
        "w-full whitespace-pre-wrap break-words rounded px-1.5 py-1 outline-none hover:bg-secondary/40 focus-visible:bg-secondary/40 focus-visible:ring-1 focus-visible:ring-ring",
        "empty:before:font-normal empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]",
        "[&_strong]:font-bold [&_mark]:rounded-sm [&_mark]:bg-[#39ff14] [&_mark]:text-black",
        className,
      )}
    />
  );
}
