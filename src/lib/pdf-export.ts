import { jsPDF } from "jspdf";
import type { BankState, Txn } from "@/lib/bank-store";
import { formatEur } from "@/lib/bank-store";
import fontUrl from "@/assets/DejaVuSans.ttf?url";
import slspLogo from "@/assets/slsp-logo.png.asset.json";
import georgeLogo from "@/assets/george-logo.png.asset.json";

async function loadImage(url: string): Promise<string | null> {
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.onerror = () => res(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// Helper na prevod fontu na base64
async function getFontData() {
  const res = await fetch(fontUrl);
  const buf = await res.arrayBuffer();
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

async function createBaseDoc() {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  try {
    const font = await getFontData();
    doc.addFileToVFS("DejaVuSans.ttf", font);
    doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
    doc.addFont("DejaVuSans.ttf", "DejaVu", "bold");
    doc.setFont("DejaVu", "normal");
  } catch (e) {
    console.warn("Font sa nepodarilo načítať, používam default.");
    doc.setFont("helvetica");
  }
  return doc;
}

function saveDoc(doc: jsPDF, filename: string) {
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function exportStatement(s: BankState, txns: Txn[]) {
  const doc = await createBaseDoc();
  
  // Hlavička
  doc.setFontSize(18);
  doc.setTextColor(0, 51, 153);
  doc.text("George - Výpis z účtu", 15, 20);
  
  doc.setFontSize(10);
  doc.setTextColor(50);
  doc.text(`Majiteľ: ${s.owner}`, 15, 30);
  doc.text(`IBAN: ${s.iban}`, 15, 36);
  doc.text(`Dátum: ${new Date().toLocaleDateString("sk-SK")}`, 150, 30);

  // Tabuľka
  doc.setDrawColor(200);
  doc.line(15, 42, 195, 42);
  
  doc.setFontSize(9);
  doc.text("Dátum", 15, 48);
  doc.text("Popis transakcie", 40, 48);
  doc.text("Suma", 150, 48, { align: "right" });
  doc.line(15, 52, 195, 52);

  let y = 60;
  for (const t of txns) {
    if (y > 280) { doc.addPage(); y = 20; }
    
    doc.text(new Date(t.date).toLocaleDateString("sk-SK"), 15, y);
    doc.text(t.counterparty.substring(0, 35), 40, y);
    
    const amount = (t.type === "in" ? "+" : "-") + formatEur(t.amount);
    doc.setTextColor(t.type === "in" ? 0 : 200, 0, 0);
    doc.text(amount, 150, y, { align: "right" });
    doc.setTextColor(0);
    
    y += 8;
  }
  saveDoc(doc, `Vypis_Uctu_${new Date().getTime()}.pdf`);
}

export async function exportReceipt(s: BankState, t: Txn) {
  const doc = await createBaseDoc();

  const pageWidth = doc.internal.pageSize.getWidth();
  const left = 15;
  const right = pageWidth - 15;
  const contentWidth = right - left;
  const date = new Date(t.date).toLocaleDateString("sk-SK");
  const amount = (t.type === "in" ? "+" : "−") + formatEur(t.amount);

  const line = (y: number) => {
    doc.setDrawColor(218, 222, 229);
    doc.setLineWidth(0.2);
    doc.line(left, y, right, y);
  };

  const row = (label: string, value: string, y: number) => {
    doc.setFontSize(9.5);
    doc.setTextColor(110, 115, 125);
    doc.text(label, left, y);

    doc.setFontSize(10);
    doc.setTextColor(25, 30, 35);
    const valueLines = doc.splitTextToSize(value || "—", contentWidth * 0.58);
    doc.text(valueLines, left + 65, y);

    const rowHeight = Math.max(9, valueLines.length * 5 + 3);
    line(y + 4 + (valueLines.length - 1) * 5);
    return y + rowHeight;
  };

  // Načítanie log
  const [slsp, george] = await Promise.all([loadImage(slspLogo.url), loadImage(georgeLogo.url)]);
  if (slsp) doc.addImage(slsp, "PNG", left, 12, 42, 13);
  else {
    doc.setFontSize(18);
    doc.setTextColor(0, 51, 153);
    doc.text("Slovenská sporiteľňa", left, 20);
  }
  if (george) doc.addImage(george, "PNG", right - 12, 12, 12, 12);

  // Hlavička potvrdenia
  const recipient = t.type === "in" ? s.owner : t.counterparty;
  doc.setFontSize(14);
  doc.setTextColor(20, 25, 30);
  doc.text(recipient || "—", left, 38);

  doc.setFontSize(9.5);
  doc.setTextColor(100, 105, 115);
  doc.text("Potvrdenie o úhrade / George", left, 45);

  doc.setFontSize(16);
  doc.setTextColor(t.type === "in" ? 0 : 20, t.type === "in" ? 130 : 20, t.type === "in" ? 70 : 20);
  doc.text(amount, right, 45, { align: "right" });

  line(52);

  // Bankové dáta a detaily transakcie
  let y = 62;
  y = row("Meno / Názov účtu", s.owner, y);
  y = row("IBAN / Číslo účtu", s.iban, y);
  y = row("Príjemca / Partner", t.counterparty, y);
  if (t.iban) {
    y = row("IBAN príjemcu", t.iban, y);
  }
  y = row("Suma", formatEur(t.amount) + " EUR", y);
  y = row("Dátum splatnosti", date, y);
  y = row("Dátum valuty", date, y);
  y = row("Popis / Správa pre prijímateľa", t.category || "Platba", y);

  // Pätička a informácie o vyhotovení
  y += 8;
  doc.setFontSize(8.5);
  doc.setTextColor(120, 125, 135);
  doc.text(`Dokument bol vyhotovený elektronicky a je platný bez podpisu.`, left, y);
  y += 5;
  doc.text(`Dátum vyhotovenia: ${new Date().toLocaleDateString("sk-SK")} ${new Date().toLocaleTimeString("sk-SK")}`, left, y);

  saveDoc(doc, `Potvrdenie_${t.id}.pdf`);
}