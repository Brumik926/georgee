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
  
  doc.setFontSize(18);
  doc.setTextColor(0, 51, 153);
  doc.text("George - Výpis z účtu", 15, 20);
  
  doc.setFontSize(10);
  doc.setTextColor(50);
  doc.text(`Majiteľ: ${s.owner}`, 15, 30);
  doc.text(`IBAN: ${s.iban}`, 15, 36);
  doc.text(`Dátum: ${new Date().toLocaleDateString("sk-SK")}`, 150, 30);
  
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

  const dateObj = new Date(t.date);
  const dateStr = dateObj.toLocaleDateString("sk-SK");
  const timeStr = dateObj.toLocaleTimeString("sk-SK");
  const dateTimeStr = `${dateStr} ${timeStr}`;
  const amountStr = (t.type === "in" ? "+" : "-") + formatEur(t.amount) + " EUR";

  // Načítanie log
  const [slsp, george] = await Promise.all([loadImage(slspLogo.url), loadImage(georgeLogo.url)]);
  if (slsp) {
    doc.addImage(slsp, "PNG", left, 12, 38, 11);
  } else {
    doc.setFontSize(16);
    doc.setTextColor(0, 51, 153);
    doc.setFont("DejaVu", "bold");
    doc.text("SLOVENSKÁ", left, 18);
    doc.setFontSize(8);
    doc.text("sporiteľňa", left, 22);
    doc.setFont("DejaVu", "normal");
  }

  // Hlavička transakcie podla vzoru (Partner / Náhľad vpravo hore suma)
  doc.setFontSize(13);
  doc.setFont("DejaVu", "bold");
  doc.setTextColor(20, 25, 30);
  doc.text(t.counterparty || "Neznámy partner", left, 32);

  doc.setFontSize(10);
  doc.setFont("DejaVu", "normal");
  doc.setTextColor(100, 105, 115);
  const subText = `${s.owner}; ; ${dateStr}`;
  doc.text(subText, left, 38);

  // Suma vpravo hore
  doc.setFontSize(14);
  doc.setFont("DejaVu", "bold");
  doc.setTextColor(t.type === "in" ? 0 : 200, t.type === "in" ? 120 : 0, 0);
  doc.text(amountStr, right, 35, { align: "right" });

  // Tenká deliaca čiara pod hlavičkou
  doc.setDrawColor(218, 222, 229);
  doc.setLineWidth(0.3);
  doc.line(left, 44, right, 44);

  // Riadky detailov presne podla vzoru SLSP
  let y = 52;
  const rowHeight = 7;

  const addDetailRow = (label: string, value: string) => {
    doc.setFontSize(9);
    doc.setFont("DejaVu", "bold");
    doc.setTextColor(80, 85, 95);
    doc.text(label, left, y);

    doc.setFont("DejaVu", "normal");
    doc.setTextColor(20, 25, 30);
    doc.text(value || "—", left + 55, y);

    y += rowHeight;
  };

  addDetailRow("IBAN", s.iban || "—");
  addDetailRow("Partner", t.counterparty || "—");
  if (t.iban) {
    addDetailRow("IBAN", t.iban);
  }
  addDetailRow("Variabilný symbol", t.vs || "—");
  addDetailRow("Konštantný symbol", "0008");
  addDetailRow("Popis transakcie", t.type === "in" ? "Prichádzajúca platba" : "Okamžitá platba (electronicky)\nOdoslaná platba");
  
  // Ak je viacriadkový popis, prispôsobíme y
  if (t.type === "out") {
    y += 4;
  }

  addDetailRow("Poznámka pre príjemcu", t.note || `${s.owner}; ; ${dateStr}`);
  addDetailRow("Čas transakcie", dateTimeStr);
  addDetailRow("Dátum valuty", dateStr);

  // Spodná deliaca čiara
  y += 4;
  doc.line(left, y, right, y);

  // Pätička dokumentu
  y += 10;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 105, 115);
  doc.text("Platba bola zaúčtovaná.", left, y);

  const printDateStr = `${dateStr} ${timeStr}`;
  doc.text(`Vytlačené dňa: ${printDateStr}`, right, y, { align: "right" });

  saveDoc(doc, `Potvrdenie_${t.id || "platby"}.pdf`);
}
