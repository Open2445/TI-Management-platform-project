from io import BytesIO
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from app import models

def generate_report_pdf(report: models.Report, iocs: list, actors: list) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40
    )
    
    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'ReportTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=24,
        leading=28,
        textColor=colors.HexColor('#0f172a'),
        spaceAfter=15
    )
    
    section_style = ParagraphStyle(
        'SectionHeader',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=colors.HexColor('#1e40af'),
        spaceBefore=15,
        spaceAfter=8,
        keepWithNext=True
    )
    
    body_style = ParagraphStyle(
        'ReportBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor('#334155'),
        spaceAfter=10
    )
    
    meta_label_style = ParagraphStyle(
        'MetaLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=12,
        textColor=colors.HexColor('#1e293b')
    )
    
    meta_val_style = ParagraphStyle(
        'MetaVal',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=12,
        textColor=colors.HexColor('#475569')
    )
    
    table_header_style = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=11,
        textColor=colors.white
    )
    
    table_body_style = ParagraphStyle(
        'TableBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=11,
        textColor=colors.HexColor('#334155')
    )
    
    story = []
    
    # Title
    story.append(Paragraph(report.title, title_style))
    story.append(Spacer(1, 10))
    
    # Metadata block
    created_str = report.created_at.strftime("%Y-%m-%d %H:%M:%S") if report.created_at else datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    meta_data = [
        [Paragraph("Report ID:", meta_label_style), Paragraph(str(report.id), meta_val_style),
         Paragraph("Created At:", meta_label_style), Paragraph(created_str, meta_val_style)]
    ]
    meta_table = Table(meta_data, colWidths=[80, 180, 80, 180])
    meta_table.setStyle(TableStyle([
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('LINEBELOW', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 15))
    
    # Summary
    if report.summary:
        story.append(Paragraph("Executive Summary", section_style))
        story.append(Paragraph(report.summary, body_style))
        story.append(Spacer(1, 10))
        
    # Content
    if report.content:
        story.append(Paragraph("Detailed Analysis", section_style))
        content_html = report.content.replace("\n", "<br/>")
        story.append(Paragraph(content_html, body_style))
        story.append(Spacer(1, 15))
        
    # Associated Indicators
    if iocs:
        story.append(Paragraph("Associated Indicators of Compromise (IOCs)", section_style))
        ioc_data = [[
            Paragraph("Indicator Value", table_header_style),
            Paragraph("Type", table_header_style),
            Paragraph("Confidence", table_header_style),
            Paragraph("Reliability", table_header_style)
        ]]
        for ioc in iocs:
            ioc_data.append([
                Paragraph(ioc.value, table_body_style),
                Paragraph(ioc.type.upper(), table_body_style),
                Paragraph(f"{ioc.confidence}%", table_body_style),
                Paragraph(ioc.source_reliability, table_body_style)
            ])
        ioc_table = Table(ioc_data, colWidths=[240, 100, 90, 90])
        ioc_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1e3a8a')),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#f8fafc')])
        ]))
        story.append(ioc_table)
        story.append(Spacer(1, 15))
        
    # Associated Threat Actors
    if actors:
        story.append(Paragraph("Associated Threat Actors", section_style))
        actor_data = [[
            Paragraph("Actor Name", table_header_style),
            Paragraph("Origin Country", table_header_style),
            Paragraph("Motivation", table_header_style),
            Paragraph("Sophistication", table_header_style)
        ]]
        for actor in actors:
            actor_data.append([
                Paragraph(actor.name, table_body_style),
                Paragraph(actor.country or "Unknown", table_body_style),
                Paragraph(actor.motivation or "Unknown", table_body_style),
                Paragraph(actor.sophistication or "Unknown", table_body_style)
            ])
        actor_table = Table(actor_data, colWidths=[150, 110, 130, 130])
        actor_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0f172a')),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#f8fafc')])
        ]))
        story.append(actor_table)
        
    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
