import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import QRCode from 'qrcode';
import { formatAmount } from './formatUtils';

export const exportToExcel = (data: any[], fileName: string) => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  XLSX.writeFile(wb, `${fileName}.xlsx`);
};

const addQRCode = async (doc: jsPDF, text: string, x: number, y: number, size: number = 20) => {
  try {
    const qrDataUrl = await QRCode.toDataURL(text);
    doc.addImage(qrDataUrl, 'PNG', x, y, size, size);
  } catch (err) {
    console.error('QR Code generation error:', err);
  }
};

const addCommonHeader = (doc: jsPDF, establishment: any, title: string) => {
  // Color Background Header - Light Slate for better visibility
  doc.setFillColor(248, 250, 252); 
  doc.rect(0, 0, 210, 40, 'F');
  
  // Clinic Logo or Default Icon
  if (establishment?.logoUrl) {
    try {
      doc.addImage(establishment.logoUrl, 'PNG', 15, 5, 25, 25);
    } catch (e) {
      doc.setDrawColor(79, 70, 229);
      doc.setLineWidth(1);
      doc.circle(25, 18, 10, 'S');
      doc.setTextColor(79, 70, 229);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('+', 23, 21);
    }
  } else {
    doc.setDrawColor(79, 70, 229);
    doc.setLineWidth(1);
    doc.circle(25, 18, 10, 'S');
    doc.setTextColor(79, 70, 229);
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text('+', 23, 21);
  }

  // Clinic Name - Darker text
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text((establishment?.establishmentName || 'Clinique Médicale').toUpperCase(), 45, 18);
  
  // Contact info in header
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(establishment?.address || 'Adresse non spécifiée', 45, 24);
  doc.text(`Tél: ${establishment?.phone || 'N/A'} | Email: ${establishment?.email || 'N/A'}`, 45, 29);
  
  // Document Title
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(79, 70, 229);
  doc.text(title, 200, 25, { align: 'right' });
};

export const generateInvoicePDF = async (invoice: any, establishment: any, generatorEmail: string = 'Système') => {
  try {
    const doc = new jsPDF();
    
    const drawInvoice = async (yOffset: number) => {
      // Light Header for visibility
      doc.setFillColor(248, 250, 252);
      doc.rect(0, yOffset, 210, 22, 'F');
      
      // Logo or Icon
      if (establishment?.logoUrl) {
        try {
          doc.addImage(establishment.logoUrl, 'PNG', 10, yOffset + 3, 15, 15);
        } catch (e) {
          doc.setDrawColor(79, 70, 229);
          doc.setLineWidth(0.5);
          doc.circle(15, yOffset + 11, 5, 'S');
          doc.setTextColor(79, 70, 229);
          doc.setFontSize(12);
          doc.text('+', 14, yOffset + 12.5);
        }
      } else {
        doc.setDrawColor(79, 70, 229);
        doc.setLineWidth(0.5);
        doc.circle(15, yOffset + 11, 5, 'S');
        doc.setTextColor(79, 70, 229);
        doc.setFontSize(12);
        doc.text('+', 14, yOffset + 12.5);
      }

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text((establishment?.establishmentName || 'Clinique Médicale').toUpperCase(), 27, yOffset + 9);
      doc.setFontSize(6);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(establishment?.address || '', 27, yOffset + 13);
      doc.text(`Tél: ${establishment?.phone || ''} | Email: ${establishment?.email || ''}`, 27, yOffset + 16);

      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(79, 70, 229);
      doc.text('FACTURE', 195, yOffset + 14, { align: 'right' });

      // QR Code
      const qrText = `INV-${invoice.id?.slice(-8)}-${invoice.patientName}-${invoice.amount}`;
      await addQRCode(doc, qrText, 175, yOffset + 18, 15);

      // Reset text color for rest of document
      doc.setTextColor(30, 41, 59);

      // Ref Info
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.text(`Référence: #FAC-${invoice.id?.slice(-6).toUpperCase() || 'N/A'}`, 195, yOffset + 35, { align: 'right' });
      doc.text(`Date d'émission: ${invoice.date || ''}`, 195, yOffset + 38, { align: 'right' });
      doc.text(`Statut: ${invoice.status || ''}`, 195, yOffset + 41, { align: 'right' });

      // Patient Info (Compact)
      doc.setFillColor(248, 250, 252);
      doc.rect(15, yOffset + 30, 120, 15, 'F');
      doc.rect(15, yOffset + 30, 120, 15);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.text('PATIENT / CLIENT', 18, yOffset + 35);
      doc.setFontSize(9);
      doc.text(invoice.patientName || 'Patient Inconnu', 18, yOffset + 40);
      doc.setFontSize(6);
      doc.setFont('helvetica', 'normal');
      doc.text(`ID: ${invoice.patientMatricule || 'N/A'} | Tél: ${invoice.patientPhone || 'N/A'}`, 70, yOffset + 40);

      // Table (Compact)
      const items = invoice.items || [];
      const tableRows = items.map((item: any) => [
        item.description || 'Prestation médicale',
        formatAmount(Number(item.price) || 0)
      ]);

      autoTable(doc, {
        startY: yOffset + 48,
        margin: { left: 15, right: 15 },
        head: [['Désignation des prestations', 'Montant']],
        body: tableRows.length > 0 ? tableRows : [['-', '0 F CFA']],
        theme: 'grid',
        styles: { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: [30, 41, 59], textColor: 255 },
        columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } }
      });

      const finalY = (doc as any).lastAutoTable.finalY + 2;
      
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      
      let currentY = finalY + 4;
      
      if (invoice.discount > 0) {
        doc.text(`Sous-total : ${formatAmount(invoice.subtotal || invoice.amount + invoice.discount)}`, 195, currentY, { align: 'right' });
        currentY += 4;
        doc.text(`Remise : - ${formatAmount(invoice.discount)}`, 195, currentY, { align: 'right' });
        currentY += 4;
      }
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(`NET À PAYER : ${formatAmount(Number(invoice.amount) || 0)}`, 195, currentY + 2, { align: 'right' });
      currentY += 8;

      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      if (invoice.amountTendered > 0) {
        doc.text(`Montant Reçu : ${formatAmount(invoice.amountTendered)}`, 195, currentY, { align: 'right' });
        currentY += 4;
      }
      if (invoice.change > 0) {
        doc.setTextColor(16, 185, 129); // emerald-500
        doc.setFont('helvetica', 'bold');
        doc.text(`Monnaie à Rendre : ${formatAmount(invoice.change)}`, 195, currentY, { align: 'right' });
        doc.setTextColor(30, 41, 59);
        currentY += 4;
      }

      // Signatures
      const sigY = currentY + 6;
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      
      doc.text('SIGNATURE ET CACHET', 140, sigY);

      // Small Footer
      doc.setFontSize(5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(148, 163, 184);
      doc.text(`Document généré par ${generatorEmail} le ${new Date().toLocaleString('fr-FR')} - Copie ${yOffset === 0 ? 'Client' : 'Administration'}`, 105, yOffset + 144, { align: 'center' });
    };

    // Draw first copy (top half)
    await drawInvoice(0);

    // Separator line (Dashed)
    doc.setLineDashPattern([2, 2], 0);
    doc.setDrawColor(200, 200, 200);
    doc.line(0, 148.5, 210, 148.5);
    doc.setLineDashPattern([], 0);

    // Draw second copy (bottom half)
    await drawInvoice(148.5);
    
    doc.save(`Facture_${invoice.id?.slice(-6) || 'N/A'}.pdf`);
  } catch (err) {
    console.error('PDF Generation Error:', err);
    alert('Erreur lors de la génération du PDF.');
  }
};

export const generateTransactionPDF = (transaction: any, establishment: any, generatorEmail: string = 'Système') => {
  try {
    const doc = new jsPDF();
    
    addCommonHeader(doc, establishment, 'REÇU');
    
    // Details
    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.rect(20, 70, 170, 60);
    
    doc.setFont('helvetica', 'bold');
    doc.text('Type:', 30, 85);
    doc.setFont('helvetica', 'normal');
    doc.text(transaction.type || 'N/A', 80, 85);
    
    doc.setFont('helvetica', 'bold');
    doc.text('Catégorie:', 30, 95);
    doc.setFont('helvetica', 'normal');
    doc.text(transaction.category || 'N/A', 80, 95);
    
    doc.setFont('helvetica', 'bold');
    doc.text('Date:', 30, 105);
    doc.setFont('helvetica', 'normal');
    doc.text(transaction.date || 'N/A', 80, 105);
    
    doc.setFont('helvetica', 'bold');
    doc.text('Description:', 30, 115);
    doc.setFont('helvetica', 'normal');
    doc.text(transaction.description || 'N/A', 80, 115);
    
    // Amount
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 70, 229);
    doc.text(`MONTANT : ${formatAmount(transaction.amount)}`, 105, 150, { align: 'center' });
    
    // Footer
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Document comptable officiel généré par ${generatorEmail} le ${new Date().toLocaleString('fr-FR')}`, 105, 280, { align: 'center' });
    
    doc.save(`Recu_${transaction.id?.slice(-6) || 'N/A'}.pdf`);
  } catch (err) {
    console.error('PDF Generation Error:', err);
  }
};

export const generateStaffCardPDF = async (staff: any, establishment: any, generatorEmail: string = 'Système') => {
  try {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [54, 86] // ID card size
    });

    // Background color for header
    doc.setFillColor(79, 70, 229); // Indigo-600
    doc.rect(0, 0, 54, 30, 'F');

    // Text on header
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.text('CARTE DE SERVICE', 27, 8, { align: 'center' });
    
    doc.setFontSize(5);
    doc.setFont('helvetica', 'normal');
    doc.text((establishment?.establishmentName || 'CLINIQUE MÉDICALE').toUpperCase(), 27, 11, { align: 'center' });

    // Logo on staff card
    if (establishment?.logoUrl) {
      try {
        doc.addImage(establishment.logoUrl, 'PNG', 2, 2, 8, 8);
      } catch (e) {
        // Fallback
      }
    }

    // Photo placeholder / border
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(17, 15, 20, 20, 2, 2, 'F');
    
    // QR Code for Service Card (Moved to the right of details)
    const qrText = `STAFF-${staff.id?.slice(-8)}-${staff.matricule}`;
    await addQRCode(doc, qrText, 36, 52, 14);
    
    if (staff.photo && staff.photo.startsWith('data:image')) {
      try {
        // Detect format
        const format = staff.photo.split(';')[0].split('/')[1].toUpperCase();
        const finalFormat = format.includes('PNG') ? 'PNG' : 'JPEG';
        doc.addImage(staff.photo, finalFormat, 18, 16, 18, 18);
      } catch (e) {
        doc.setTextColor(79, 70, 229);
        doc.setFontSize(12);
        doc.text('IMG', 27, 26, { align: 'center' });
      }
    } else {
      doc.setTextColor(79, 70, 229);
      doc.setFontSize(12);
      doc.text('👤', 27, 26, { align: 'center' });
    }

    // Info Section
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`${staff.firstName || ''} ${staff.lastName || ''}`.toUpperCase(), 27, 42, { align: 'center' });
    
    doc.setFontSize(7);
    doc.setTextColor(79, 70, 229);
    doc.text(staff.role?.toUpperCase() || 'COLLABORATEUR', 27, 46, { align: 'center' });

    // Details
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(6);
    doc.text('MATRICULE', 10, 55);
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(7);
    doc.text(staff.matricule || 'N/A', 10, 59);

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(6);
    doc.text('TÉLÉPHONE', 10, 65);
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(7);
    doc.text(staff.phone || 'N/A', 10, 69);

    // Bottom text
    doc.setFontSize(6);
    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.text('ÉMISE LE: ' + new Date().toLocaleDateString('fr-FR'), 27, 82, { align: 'center' });

    doc.save(`Carte_${staff.lastName || 'Staff'}.pdf`);
  } catch (err) {
    console.error('PDF Generation Error:', err);
    alert('Erreur lors de la génération de la carte. Veuillez vérifier les informations du membre.');
  }
};

export const generatePayslipPDF = async (payslip: any, staff: any, establishment: any, generatorEmail: string = 'Système') => {
  const doc = new jsPDF();
  
  addCommonHeader(doc, establishment, 'BULLETIN DE PAIE');
  
  const qrText = `PAY-${payslip.id?.slice(-8)}-${payslip.staffName}-${payslip.period}-${payslip.netPay}`;
  
  // Right Column: QR Code and Generation Date
  const qrX = 175;
  const qrY = 45;
  const qrSize = 20;
  await addQRCode(doc, qrText, qrX, qrY, qrSize);
  
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Date de génération: ${new Date().toLocaleString('fr-FR')}`, qrX + qrSize/2, qrY + qrSize + 5, { align: 'center' });
  
  // Employee and Period Info Section
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  
  // Left Column: Employee Details
  doc.setFont('helvetica', 'bold');
  doc.text(`Matricule Employé: ${staff?.matricule || 'N/A'}`, 20, 55);
  doc.text(`Nom et Prénoms: ${payslip.staffName || staff?.lastName + ' ' + staff?.firstName}`, 20, 61);
  doc.text(`Numéro de Téléphone: ${staff?.phone || 'N/A'}`, 20, 67);
  
  doc.setFont('helvetica', 'normal');
  doc.text(`Période: ${payslip.period}`, 20, 73);
  doc.text(`Émis par: ${generatorEmail}`, 20, 79);
  
  // Reset for table
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  
  // Salary Details Table
  const rows = [
    ['Salaire de Base', formatAmount(payslip.baseSalary)],
    ['Primes / Bonus', formatAmount(payslip.bonuses || 0)],
    ['Cotisation CNSS', `-${formatAmount(payslip.cnss_amount || 0)}`],
    ['Prêt / Avances', `-${formatAmount(payslip.loan_deduction || 0)}`],
    ['Autres Retenues', `-${formatAmount(payslip.deductions || 0)}`],
  ];
  
  autoTable(doc, {
    startY: 95,
    head: [['Description', 'Montant']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85] }
  });
  
  const finalY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.text(`NET À PAYER : ${formatAmount(payslip.netPay)}`, 190, finalY, { align: 'right' });
  
  // Signatures interverties (Employer vs Employee)
  doc.setFont('helvetica', 'normal');
  doc.text('Signature de l\'Employé', 40, finalY + 40);
  doc.text('Signature de l\'Employeur', 140, finalY + 40);
  
  doc.save(`Bulletin_${payslip.staffName}_${payslip.period}.pdf`);
};

export const generateLabResultPDF = (analysis: any, establishment: any, generatorEmail: string = 'Système') => {
  try {
    const doc = new jsPDF();
    
    addCommonHeader(doc, establishment, 'LABORATOIRE');
    
    // Patient & Info Info
    doc.rect(20, 70, 170, 45);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('PATIENT:', 25, 80);
    doc.setFont('helvetica', 'normal');
    doc.text(analysis.patientName || 'N/A', 60, 80);
    
    doc.setFont('helvetica', 'bold');
    doc.text('TYPE D\'EXAMEN:', 25, 88);
    doc.setFont('helvetica', 'normal');
    doc.text(analysis.testType || 'N/A', 60, 88);
    
    doc.setFont('helvetica', 'bold');
    doc.text('MÉDECIN:', 25, 96);
    doc.setFont('helvetica', 'normal');
    doc.text(analysis.doctorName || 'N/A', 60, 96);
    
    doc.setFont('helvetica', 'bold');
    doc.text('DATE:', 25, 104);
    doc.setFont('helvetica', 'normal');
    const dateStr = analysis.createdAt?.toDate ? analysis.createdAt.toDate().toLocaleDateString() : new Date().toLocaleDateString();
    doc.text(dateStr, 60, 104);

    // Results Table
    autoTable(doc, {
      startY: 125,
      head: [['Paramètre / Observation', 'Résultat']],
      body: [
        [analysis.testType || 'Analyse', analysis.result || 'En attente']
      ],
      theme: 'striped',
      headStyles: { fillColor: [79, 70, 229] }
    });
    
    // Notes
    let finalY = (doc as any).lastAutoTable.finalY + 15;
    if (analysis.notes) {
      doc.setFont('helvetica', 'bold');
      doc.text('NOTES ET OBSERVATIONS:', 20, finalY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const splitNotes = doc.splitTextToSize(analysis.notes, 170);
      doc.text(splitNotes, 20, finalY + 7);
      finalY += (splitNotes.length * 5) + 15;
    }

    // Signatures
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Le Laboratin:', 20, finalY + 10);
    doc.setFont('helvetica', 'normal');
    doc.text(analysis.laboratinName || 'N/A', 20, finalY + 17);
    
    doc.setFont('helvetica', 'bold');
    doc.text('Le Médecin Chef:', 140, finalY + 10);
    doc.setFont('helvetica', 'normal');
    doc.text(establishment?.doctorChief || 'Dr. Chef de Clinique', 140, finalY + 17);
    
    // Seal/Footer
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Document généré par ${generatorEmail} le ${new Date().toLocaleString('fr-FR')}`, 105, 285, { align: 'center' });

    doc.save(`Resultat_${analysis.patientName?.replace(' ', '_')}_${dateStr}.pdf`);
  } catch (err) {
    console.error('PDF Generation Error:', err);
    alert('Erreur lors de la génération du PDF.');
  }
};

export const generatePrescriptionPDF = (prescription: any, establishment: any, generatorEmail: string = 'Système') => {
  try {
    const doc = new jsPDF();
    
    addCommonHeader(doc, establishment, 'ORDONNANCE');
    
    // Patient & Doctor Info
    doc.setFillColor(248, 250, 252);
    doc.rect(20, 80, 170, 35, 'F');
    doc.rect(20, 80, 170, 35);
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 70, 229);
    doc.text('PATIENT', 25, 88);
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.text(prescription.patientName || 'Inconnu', 25, 96);
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 70, 229);
    doc.text('MÉDECIN', 120, 88);
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.text(`Dr. ${prescription.doctorName || 'N/A'}`, 120, 96);
    
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Date: ${prescription.date || ''}`, 25, 106);
    
    // Medications Table
    const tableRows = (prescription.items || []).map((item: any) => [
      item.medicationName || '',
      item.dosage || '',
      item.duration || ''
    ]);
    
    autoTable(doc, {
      startY: 125,
      head: [['Médicament', 'Posologie', 'Durée']],
      body: tableRows,
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229], textColor: 255 },
      bodyStyles: { fontSize: 10 }
    });
    
    // Signature space
    const finalY = (doc as any).lastAutoTable.finalY + 40;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Signature & Cachet du Médecin', 120, finalY);
    doc.line(120, finalY + 2, 180, finalY + 2);
    
    // Footer
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Document médical généré par ${generatorEmail} le ${new Date().toLocaleString('fr-FR')}`, 105, 280, { align: 'center' });
    
    doc.save(`Ordonnance_${prescription.id?.slice(-6) || 'N/A'}.pdf`);
  } catch (err) {
    console.error('PDF Generation Error:', err);
  }
};

export const generateLeavePDF = async (leave: any, staff: any, establishment: any, generatorEmail: string = 'Système') => {
  try {
    const doc = new jsPDF();
    
    addCommonHeader(doc, establishment, 'CONGÉ');
    
    // QR Code for Leave
    const qrText = `LEAVE-${leave.id?.slice(-8)}-${staff.lastName}-${leave.startDate}`;
    await addQRCode(doc, qrText, 175, 45, 20);

    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('TITRE DE CONGÉ', 105, 70, { align: 'center' });
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    const content = `Nous soussignés, ${establishment.establishmentName || 'La Direction'}, certifions par la présente que l'employé(e) :`;
    doc.text(content, 20, 90);
    
    doc.setFont('helvetica', 'bold');
    doc.text(`Nom & Prénoms: ${staff.firstName} ${staff.lastName}`, 30, 105);
    doc.text(`Matricule: ${staff.matricule || 'N/A'}`, 30, 115);
    doc.text(`Téléphone: ${staff.phone || 'N/A'}`, 30, 125);
    
    doc.setFont('helvetica', 'normal');
    doc.text(`Est autorisé(e) à prendre un congé du ${leave.startDate} au ${leave.endDate}.`, 20, 145);
    doc.text(`Type de congé: ${leave.type}`, 20, 155);
    doc.text(`Motif: ${leave.reason || 'N/A'}`, 20, 165);
    
    doc.text('Fait à ...................................... , le ' + new Date().toLocaleDateString('fr-FR'), 120, 190);
    
    // Signatures
    doc.setFont('helvetica', 'bold');
    doc.text('Signature de l\'Employé', 40, 230);
    doc.text('Signature de la Direction', 130, 230);
    
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Document généré par ${generatorEmail} le ${new Date().toLocaleString('fr-FR')}`, 105, 285, { align: 'center' });
    
    doc.save(`Titre_Conge_${staff.lastName}_${leave.startDate}.pdf`);
  } catch (err) {
    console.error(err);
  }
};
