"""Distill the supplied reference into a text-only reusable report; keep source formatting."""
import sys, json, hashlib, copy
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from lxml import etree as E
source, output = map(Path, sys.argv[1:3])
ns = {'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
w = '{'+ns['w']+'}'
def value(node, text):
    for extra in node.xpath('.//w:sym|.//w:tab|.//w:br',namespaces=ns):extra.getparent().remove(extra)
    nodes=node.findall('.//w:t',ns)
    if nodes:
        nodes[0].text=text
        for n in nodes[1:]: n.text=''
    elif text:
        paragraph=node if node.tag==w+'p' else node.find('.//w:p',ns)
        if paragraph is None:paragraph=E.SubElement(node,w+'p')
        run=E.SubElement(paragraph,w+'r')
        props=E.SubElement(run,w+'rPr')
        E.SubElement(props,w+'rFonts',{w+'ascii':'TH SarabunPSK',w+'hAnsi':'TH SarabunPSK',w+'cs':'TH SarabunPSK'})
        E.SubElement(props,w+'sz',{w+'val':'32'})
        E.SubElement(run,w+'t').text=text
with ZipFile(source) as original:
    root=E.fromstring(original.read('word/document.xml'));body=root.find('w:body',ns);children=list(body)
    cutoff=next(i for i,node in enumerate(children) if 'ภาพประกอบการรายงานโครงการ' in ''.join(node.xpath('.//w:t/text()',namespaces=ns)))
    for node in children[cutoff:]:
        if node.tag!=w+'sectPr': body.remove(node)
    replacements={
      1:'ส่วนราชการ   {{school}}  {{province}}',2:'ที่   {{memoNumber}}     วันที่  {{reportDate}}',3:'เรื่อง   รายงานผลการปฏิบัติงาน{{projectName}}',5:'เรียน ผู้อำนวยการ{{school}}',
      6:'ด้วยข้าพเจ้า {{owner}} ได้รับมอบหมายให้ดำเนินงานตามแผนปฏิบัติการปีงบประมาณ {{fiscalYear}} {{school}} ใน{{projectName}} บัดนี้การปฏิบัติงาน{{projectName}} ได้จัดดำเนินกิจกรรมเสร็จสิ้นเรียบร้อยแล้ว จึงเสนอรายงานผลการปฏิบัติกิจกรรมตามแบบรายงานที่แนบมาด้วยนี้',
      10:'({{owner}})',11:'ตำแหน่ง {{position}}',19:'({{director}})',20:'ผู้อำนวยการ{{school}}',
      23:'รายงานผลการปฏิบัติงานตามโครงการ/กิจกรรม   {{school}}   ปีงบประมาณ {{fiscalYear}}',25:'ชื่อโครงการ {{projectName}}',26:'สนองยุทธศาสตร์ชาติ {{nationalStrategy}}',28:'เป้าประสงค์ {{goals}}',30:'{{areaPolicy}}',32:'ฝ่ายผู้รับผิดชอบ {{department}}',33:'ผู้รับผิดชอบโครงการ {{owner}}',34:'ลักษณะโครงการ {{projectType}}',35:'งบประมาณทั้งสิ้น {{plannedBudget}} บาท',
      38:'{{objectives}}',40:'{{status}}',42:'1. เวลาดำเนินการตามแผน {{plannedPeriod}}',43:'2. เวลาดำเนินการจริง {{actualPeriod}}',44:'{{scheduleResult}}',50:'{{participants}}',52:'{{implementationSteps}}',57:'1. งบประมาณที่จัดสรรตามแผน {{plannedBudget}} บาท',58:'2. งบประมาณที่ใช้จริง {{actualExpense}} บาท',60:'{{budgetResult}}',63:'{{quantitativeIndicators}}',66:'{{qualitativeIndicators}}',72:'{{overallResult}}',74:'{{recommendations}}',76:'จุดเด่นของ{{projectName}}',77:'{{strengths}}',79:'{{weaknesses}}',82:'({{owner}})',83:'{{position}} {{school}}',89:'({{director}})',90:'ผู้อำนวยการ{{school}}',95:'การประเมินผลโครงการตามแผนปฏิบัติการ {{school}} ปีงบประมาณ {{fiscalYear}}',96:'ชื่อโครงการ {{projectName}}',97:'คำชี้แจง ให้ผู้ประเมินทำเครื่องหมาย / ในช่องที่ตรงกับสภาพการปฏิบัติงานจริง 4 ระดับดีมาก 3 ระดับดี 2 ระดับพอใช้ 1 ระดับควรปรับปรุง 0 ปรับปรุงใหม่ คะแนนรวมตั้งแต่ 40 ขึ้นไป ถือว่าเป็นโครงการที่ดี',101:'({{owner}})'
    }
    for index,text in replacements.items():value(children[index],text)
    value(children[83],'{{position}}')
    # Keep each signature's line, name and role centered in one right-hand block.
    for group in [(9,10,11),(18,19,20),(81,82,83),(88,89,90),(100,101,102)]:
        for offset,index in enumerate(group):
            pr=children[index].find('w:pPr',ns)
            if pr is None:pr=E.SubElement(children[index],w+'pPr')
            for tag in ['ind','tabs','jc','spacing']:
                for old in pr.findall('w:'+tag,ns):pr.remove(old)
            E.SubElement(pr,w+'ind',{w+'left':'4500',w+'right':'0',w+'firstLine':'0'})
            E.SubElement(pr,w+'jc',{w+'val':'center'})
            E.SubElement(pr,w+'spacing',{w+'before':'0',w+'after':'0',w+'line':'276',w+'lineRule':'auto'})
    value(children[85],'.'*80+'\n'+'.'*80)
    for index in [9,18,81,88,100]:value(children[index],'ลงชื่อ ......................................................')
    for index in [18,81,88,100]:
        pr=children[index].find('w:pPr',ns)
        if pr is None:pr=E.SubElement(children[index],w+'pPr')
        spacing=pr.find('w:spacing',ns)
        if spacing is None:spacing=E.SubElement(pr,w+'spacing')
        spacing.set(w+'before','864')
        if pr.find('w:keepNext',ns) is None:E.SubElement(pr,w+'keepNext')
    for index in [19,82,89,101]:
        pr=children[index].find('w:pPr',ns)
        if pr is None:pr=E.SubElement(children[index],w+'pPr')
        if pr.find('w:keepNext',ns) is None:E.SubElement(pr,w+'keepNext')
    for index in [20,83,90,102]:
        pr=children[index].find('w:pPr',ns)
        if pr is None:pr=E.SubElement(children[index],w+'pPr')
        keep=pr.find('w:keepNext',ns)
        if keep is None:keep=E.SubElement(pr,w+'keepNext')
        keep.set(w+'val','0')
    for node in root.findall('.//w:lastRenderedPageBreak',ns):node.getparent().remove(node)
    for index in [23,95]:
        pr=children[index].find('w:pPr',ns)
        if pr is None:pr=E.SubElement(children[index],w+'pPr')
        if pr.find('w:pageBreakBefore',ns) is None:E.SubElement(pr,w+'pageBreakBefore')
    for index in [37,39,41,49,51,56,61,62,65,68,71,73,75,78,95,96]:
        pr=children[index].find('w:pPr',ns)
        if pr is None:pr=E.SubElement(children[index],w+'pPr')
        if pr.find('w:keepNext',ns) is None:E.SubElement(pr,w+'keepNext')
    for index in [21,22,27,31,45,46,53,54,55,64,67,86,87,91,92,93,94]:
        if children[index].getparent() is body:body.remove(children[index])
    for node in children[23:95]:
        if node.getparent() is body and node.tag==w+'p' and not ''.join(node.xpath('.//w:t/text()',namespaces=ns)).strip():body.remove(node)
        elif node.getparent() is body and node.tag==w+'p':
            pr=node.find('w:pPr',ns)
            if pr is None:pr=E.SubElement(node,w+'pPr')
            spacing=pr.find('w:spacing',ns)
            if spacing is None:spacing=E.SubElement(pr,w+'spacing')
            spacing.set(w+'line','276');spacing.set(w+'lineRule','auto')
    tables=body.findall('w:tbl',ns)
    activity=tables[0];rows=activity.findall('w:tr',ns);prototype=copy.deepcopy(rows[2])
    for row in rows[2:]:activity.remove(row)
    for cell,text in zip(prototype.findall('w:tc',ns),['{{activity.name}}','{{activity.indicator}}','{{activity.expense}}','{{activity.achieved}}','{{activity.notAchieved}}','{{activity.note}}']):value(cell,text)
    # Move a complete activity to the next page instead of leaving the blank
    # lower portion of a split row underneath the repeated header.
    row_properties=prototype.find('w:trPr',ns)
    if row_properties is None:row_properties=E.SubElement(prototype,w+'trPr')
    if row_properties.find('w:cantSplit',ns) is None:E.SubElement(row_properties,w+'cantSplit')
    for height in list(row_properties.findall('w:trHeight',ns)):row_properties.remove(height)
    for cell in prototype.findall('w:tc',ns):
        for extra in cell.findall('w:p',ns)[1:]:cell.remove(extra)
        for p in cell.findall('w:p',ns):
            props=p.find('w:pPr',ns)
            if props is None:props=E.SubElement(p,w+'pPr')
            for old in list(props.findall('w:keepNext',ns)):props.remove(old)
            E.SubElement(props,w+'keepNext',{w+'val':'0'})
    activity.append(prototype)
    # Keep both header rows together and repeat them when activities span pages.
    for row in activity.findall('w:tr',ns)[:2]:
        pr=row.find('w:trPr',ns)
        if pr is None:pr=E.SubElement(row,w+'trPr')
        if pr.find('w:tblHeader',ns) is None:E.SubElement(pr,w+'tblHeader')
    # The reference's activity grid extends past the printable width. Fit its
    # existing column proportions to the retained page margins.
    for table in tables:
        # Widen both sides, prioritising the budget and percentage columns.
        target_width=11000 if table is activity else 9360
        table_indent=-820 if table is activity else 0
        grid=table.find('w:tblGrid',ns);cols=list(grid);total=sum(int(c.get(w+'w')) for c in cols)
        widths=[round(int(c.get(w+'w'))*target_width/total) for c in cols];widths[-1]+=target_width-sum(widths)
        if table is activity:widths=[2300,2900,1650,1500,1500,1150]
        for col,width in zip(cols,widths):col.set(w+'w',str(width))
        pr=table.find('w:tblPr',ns)
        for tag in ['tblW','tblInd','tblLayout']:
            el=pr.find('w:'+tag,ns)
            if el is None:el=E.SubElement(pr,w+tag)
            if tag=='tblLayout':el.set(w+'type','fixed')
            else:el.set(w+'w',str(target_width if tag=='tblW' else table_indent));el.set(w+'type','dxa')
        for row in table.findall('w:tr',ns):
            index=0
            for cell in row.findall('w:tc',ns):
                cp=cell.find('w:tcPr',ns);span=cp.find('w:gridSpan',ns);count=int(span.get(w+'val')) if span is not None else 1
                width=cp.find('w:tcW',ns)
                if width is None:width=E.SubElement(cp,w+'tcW')
                width.set(w+'w',str(sum(widths[index:index+count])));width.set(w+'type','dxa');index+=count
    # Preserve the blank assessment form; do not copy the example's scores or success marks.
    for row in tables[1].findall('w:tr',ns)[2:]:
        for cell in row.findall('w:tc',ns)[1:]:value(cell,'')
    while len(body)>1 and body[-2].tag==w+'p' and not ''.join(body[-2].xpath('.//w:t/text()',namespaces=ns)).strip():body.remove(body[-2])
    output.parent.mkdir(parents=True,exist_ok=True)
    with ZipFile(output,'w',ZIP_DEFLATED) as target:
        for part in original.infolist():
            if part.filename.startswith('word/media/') or part.filename.startswith('docProps/thumbnail'):continue
            data=original.read(part.filename)
            if part.filename=='word/document.xml':data=E.tostring(root,xml_declaration=True,encoding='UTF-8',standalone=True)
            if part.filename.endswith('.xml') and part.filename.startswith('word/'):
                doc=E.fromstring(data)
                for node in doc.xpath('//w:drawing|//w:pict',namespaces=ns):node.getparent().remove(node)
                data=E.tostring(doc,xml_declaration=True,encoding='UTF-8',standalone=True)
            if part.filename.endswith('.rels'):
                doc=E.fromstring(data)
                for rel in list(doc):
                    if rel.get('Type','').endswith('/image') or rel.get('Type','').endswith('/metadata/thumbnail'):doc.remove(rel)
                data=E.tostring(doc,xml_declaration=True,encoding='UTF-8',standalone=True)
            target.writestr(part,data)
    evidence={'source':str(source),'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'output':str(output),'removedImages':58,'retainedBodyBeforeImageAppendix':cutoff,'fonts':root.xpath('//w:rFonts/@w:ascii',namespaces=ns),'sections':[dict((E.QName(child).localname,dict(child.attrib)) for child in section if E.QName(child).localname in ['pgSz','pgMar']) for section in root.findall('.//w:sectPr',ns)]}
    Path('artifacts/project-report/template-evidence.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2),encoding='utf-8')
from docx import Document
from docx.shared import Cm, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
document=Document(output)
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.table import _Cell
paragraphs=document.paragraphs

def official_run(paragraph,text,size=16,bold=False,dotted=False):
    run=paragraph.add_run(text)
    run.font.name='TH SarabunPSK';run.font.size=Pt(size);run.bold=bold;run.underline=False
    rp=run._element.get_or_add_rPr()
    fonts=rp.find(qn('w:rFonts'))
    for attr in ['ascii','hAnsi','eastAsia','cs']:fonts.set(qn('w:'+attr),'TH SarabunPSK')
    size_cs=OxmlElement('w:szCs');size_cs.set(qn('w:val'),str(size*2));rp.append(size_cs)
    return run

def memo_line(paragraph):
    paragraph.clear()
    pr=paragraph._p.get_or_add_pPr()
    for tag in ['tabs','ind','jc','pBdr']:
        for node in list(pr.findall(qn('w:'+tag))):pr.remove(node)
    for node in pr.findall('.//'+qn('w:u')):node.getparent().remove(node)
    paragraph.alignment=WD_ALIGN_PARAGRAPH.LEFT
    paragraph.paragraph_format.space_before=Pt(0)
    paragraph.paragraph_format.space_after=Pt(0)
    paragraph.paragraph_format.line_spacing=1.15
    paragraph.paragraph_format.keep_with_next=True

# Garuda and title share a stable borderless header row. A matching empty
# right cell keeps the title centred on the page rather than beside the image.
header=document.add_table(rows=1,cols=3)
header.autofit=False
page_width=document.sections[0].page_width-document.sections[0].left_margin-document.sections[0].right_margin
widths=[Cm(1.8),page_width-Cm(3.6),Cm(1.8)]
for column,width in zip(header.columns,widths):column.width=width
for cell,width in zip(header.rows[0].cells,widths):
    cell.width=width;cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.BOTTOM
    margins=OxmlElement('w:tcMar')
    for side in ['top','left','bottom','right']:
        margin=OxmlElement('w:'+side);margin.set(qn('w:w'),'0');margin.set(qn('w:type'),'dxa');margins.append(margin)
    cell._tc.get_or_add_tcPr().append(margins)
    memo_line(cell.paragraphs[0])
pr=header._tbl.tblPr
borders=OxmlElement('w:tblBorders')
for side in ['top','left','bottom','right','insideH','insideV']:
    edge=OxmlElement('w:'+side);edge.set(qn('w:val'),'nil');borders.append(edge)
pr.append(borders)
header.cell(0,0).paragraphs[0].add_run().add_picture(str(output.parent/'garuda.png'),height=Cm(1.5))
title=header.cell(0,1).paragraphs[0];title.alignment=WD_ALIGN_PARAGRAPH.CENTER
official_run(title,'บันทึกข้อความ',29,True)
paragraphs[0]._p.addprevious(header._tbl)
paragraphs[0]._p.getparent().remove(paragraphs[0]._p)

def memo_fields(anchor,widths,fields):
    table=document.add_table(rows=1,cols=len(widths))
    table.autofit=False
    for column,width in zip(table.columns,widths):column.width=width
    borders=OxmlElement('w:tblBorders')
    for side in ['top','left','bottom','right','insideH','insideV']:
        edge=OxmlElement('w:'+side);edge.set(qn('w:val'),'nil');borders.append(edge)
    table._tbl.tblPr.append(borders)
    for cell,width,(text,is_label) in zip(table.rows[0].cells,widths,fields):
        cell.width=width
        cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP
        cp=cell._tc.get_or_add_tcPr()
        margins=OxmlElement('w:tcMar')
        for side in ['top','left','bottom','right']:
            margin=OxmlElement('w:'+side);margin.set(qn('w:w'),'0');margin.set(qn('w:type'),'dxa');margins.append(margin)
        cp.append(margins)
        paragraph=cell.paragraphs[0];memo_line(paragraph)
        paragraph.paragraph_format.line_spacing=Pt(24)
        # A zero-width 20 pt strut gives labels and 16 pt data the same native
        # baseline, including empty fields. Do not offset individual data runs.
        if not is_label:official_run(paragraph,'\u200b',20,True)
        field_run=official_run(paragraph,text,20 if is_label else 16,is_label)
        if is_label:
            # Compensate for the different 20/16 pt Sarabun ascenders while
            # keeping the shared 24 pt line box unchanged.
            position=OxmlElement('w:position');position.set(qn('w:val'),'-3')
            field_run._element.get_or_add_rPr().append(position)
        if not is_label:
            # Native Word dotted underline follows the data baseline directly.
            props=field_run._element.get_or_add_rPr()
            for old in list(props.findall(qn('w:u'))):props.remove(old)
            underline=OxmlElement('w:u');underline.set(qn('w:val'),'dotted');props.append(underline)
    anchor._p.addprevious(table._tbl)
    anchor._p.getparent().remove(anchor._p)

memo_fields(paragraphs[1],[Cm(2.5),page_width-Cm(2.5)],[('ส่วนราชการ',True),('{{memoAgency}}',False)])
memo_fields(paragraphs[2],[Cm(.6),Cm(7.8),Cm(1.2),page_width-Cm(9.6)],[('ที่',True),('{{memoNumber}}',False),('วันที่',True),('{{memoDate}}',False)])
memo_fields(paragraphs[3],[Cm(1.2),page_width-Cm(1.2)],[('เรื่อง',True),('รายงานผลการปฏิบัติงาน{{projectName}}',False)])

# Word uses Thai Distributed; the web preview supplies Thai word boundaries.
paragraphs[6].alignment=WD_ALIGN_PARAGRAPH.THAI_JUSTIFY
paragraphs[6].paragraph_format.first_line_indent=Cm(1.25)
paragraphs[6].paragraph_format.line_spacing=1.15

# Project metadata: bold labels, regular values, a common value tab stop.
from docx.enum.text import WD_TAB_ALIGNMENT
metadata={
 'ชื่อโครงการ {{projectName}}':('โครงการ','{{projectName}}'),
 'สนองยุทธศาสตร์ชาติ {{nationalStrategy}}':('สนองยุทธศาสตร์ชาติที่','{{nationalStrategy}}'),
 'เป้าประสงค์ {{goals}}':('เป้าประสงค์','{{goals}}'),
 'ฝ่ายผู้รับผิดชอบ {{department}}':('ฝ่ายผู้รับผิดชอบ','{{department}}'),
 'ผู้รับผิดชอบโครงการ {{owner}}':('ผู้รับผิดชอบโครงการ','{{owner}}'),
 'ลักษณะโครงการ {{projectType}}':('ลักษณะโครงการ','{{projectType}}'),
 'งบประมาณทั้งสิ้น {{plannedBudget}} บาท':('งบประมาณทั้งสิ้น','{{plannedBudget}} บาท'),
}
for p in document.paragraphs:
    original=p.text
    if original in metadata:
        label,data=metadata[original]
        memo_line(p)
        p.paragraph_format.keep_with_next=False
        p.paragraph_format.tab_stops.add_tab_stop(Cm(3.8),WD_TAB_ALIGNMENT.LEFT)
        if label=='สนองยุทธศาสตร์ชาติที่':
            p.paragraph_format.left_indent=Cm(3.8)
            p.paragraph_format.first_line_indent=Cm(-3.8)
        official_run(p,label,bold=True)
        official_run(p,'\t'+data)
    elif original=='{{areaPolicy}}':
        memo_line(p)
        p.paragraph_format.keep_with_next=False
        p.paragraph_format.first_line_indent=Cm(3.8)
        official_run(p,original)
    elif original.startswith('สนองนโยบายของสำนักงานเขตพื้นที่'):
        memo_line(p)
        official_run(p,'สนองนโยบายของสำนักงานเขตพื้นที่ ฯ',bold=True)

section_values={
 '{{objectives}}','{{status}}','{{participants}}','{{implementationSteps}}',
 '{{quantitativeIndicators}}','{{qualitativeIndicators}}','{{overallResult}}',
 '{{recommendations}}','{{strengths}}','{{weaknesses}}','{{budgetResult}}',
 '1. งบประมาณที่จัดสรรตามแผน {{plannedBudget}} บาท',
 '2. งบประมาณที่ใช้จริง {{actualExpense}} บาท',
}
for p in document.paragraphs:
    if p.text in section_values:
        content=p.text
        memo_line(p)
        p.paragraph_format.left_indent=Cm(2.5 if content in ['{{quantitativeIndicators}}','{{qualitativeIndicators}}'] else 1.25)
        p.paragraph_format.first_line_indent=Cm(0)
        p.paragraph_format.right_indent=Cm(0)
        p.paragraph_format.keep_with_next=False
        if content in ['{{quantitativeIndicators}}','{{qualitativeIndicators}}']:
            p.alignment=WD_ALIGN_PARAGRAPH.THAI_JUSTIFY
        official_run(p,content)

for p in document.paragraphs:
    if p.text in ['1. เวลาดำเนินการตามแผน {{plannedPeriod}}','2. เวลาดำเนินการจริง {{actualPeriod}}']:
        content=p.text.replace('เวลาดำเนินการจริง ','เวลาดำเนินการจริง เริ่ม ')
        memo_line(p)
        p.paragraph_format.left_indent=Cm(1.25)
        p.paragraph_format.space_after=Pt(6)
        official_run(p,content)
    elif p.text=='{{scheduleResult}}':
        for key in ['scheduleOnPlan','scheduleEarly','scheduleLate']:
            line=p.insert_paragraph_before()
            memo_line(line)
            line.paragraph_format.left_indent=Cm(2.5)
            line.paragraph_format.space_after=Pt(6)
            official_run(line,'{{'+key+'}}')
        p._element.getparent().remove(p._element)

for p in document.paragraphs:
    if p.text.strip()=='ความคิดเห็นผู้อำนวยการโรงเรียน':
        p.paragraph_format.keep_with_next=True
        following=p._p.getnext()
        while following is not None and following.tag==qn('w:p'):
            visible=''.join(node.text or '' for node in following.findall('.//'+qn('w:t')))
            if not visible.strip() or set(visible.strip())<=set('.\n '):
                old=following;following=following.getnext();old.getparent().remove(old)
            else:break
        anchor=p._p
        for index in range(3):
            line=document.add_paragraph()
            memo_line(line)
            line.paragraph_format.keep_with_next=index<2
            line.alignment=WD_ALIGN_PARAGRAPH.DISTRIBUTE
            official_run(line,'.'*180)
            anchor.addnext(line._p);anchor=line._p
    if p.text.startswith('9.'):
        p.paragraph_format.space_before=Pt(18.4)

for table in document.tables:
    if '{{activity.name}}' not in '\n'.join(cell.text for row in table.rows for cell in row.cells):continue
    header_rows=table._tbl.findall(qn('w:tr'))
    for cell,lines in [
        (_Cell(header_rows[0].findall(qn('w:tc'))[2],table),['งบประมาณที่ใช้','ดำเนินโครงการ','(บาท)']),
        (_Cell(header_rows[1].findall(qn('w:tc'))[3],table),['บรรลุ','เป้าหมาย','(ร้อยละ)']),
        (_Cell(header_rows[1].findall(qn('w:tc'))[4],table),['ไม่บรรลุ','เป้าหมาย','(ร้อยละ)']),
        (_Cell(header_rows[1].findall(qn('w:tc'))[5],table),['หมายเหตุ']),
    ]:
        cell.text=''
        for index,text in enumerate(lines):
            p=cell.paragraphs[0] if index==0 else cell.add_paragraph()
            memo_line(p)
            p.alignment=WD_ALIGN_PARAGRAPH.CENTER
            official_run(p,text)

# The assessment is a compact 14 pt, single-spaced section of its own.
assessment_started=False
from docx.text.paragraph import Paragraph
for element in document.element.body:
    if element.tag==qn('w:p'):
        p=Paragraph(element,document)
        if p.text.startswith('การประเมินผลโครงการตามแผนปฏิบัติการ'):
            assessment_started=True
        if not assessment_started:continue
        if p.text.startswith('ลงชื่อ '):
            p.clear()
            official_run(p,'ลงชื่อ '+'.'*45+' ผู้รายงาน',size=14)
        if p.text.startswith(('การประเมินผลโครงการตามแผนปฏิบัติการ','โครงการ\t','คำชี้แจง')):
            content=p.text
            if content.startswith('โครงการ\t'):content='ชื่อโครงการ  {{projectName}}'
            bold=not content.startswith('คำชี้แจง')
            p.clear()
            pr=p._p.get_or_add_pPr()
            for tag in ['tabs','ind','jc']:
                for old in list(pr.findall(qn('w:'+tag))):pr.remove(old)
            p.alignment=WD_ALIGN_PARAGRAPH.CENTER
            official_run(p,content,size=14,bold=bold)
    if not assessment_started:continue
    for node in element.iter(qn('w:p')):
        p=Paragraph(node,document)
        p.paragraph_format.line_spacing=1
        p.paragraph_format.space_after=Pt(0)
        if p.text.strip()=='ผู้ประเมิน':
            p.clear()
            official_run(p,'ผู้ประเมิน',size=14)
            p.paragraph_format.space_before=Pt(0)
            previous=p._p.getprevious()
            while previous is not None and previous.tag==qn('w:p') and not ''.join(previous.itertext()).strip():
                old=previous;previous=previous.getprevious();old.getparent().remove(old)
        for run in p.runs:
            run.font.name='TH SarabunPSK';run.font.size=Pt(14)
            for tag in ['szCs']:
                rp=run._element.get_or_add_rPr()
                for old in list(rp.findall(qn('w:'+tag))):rp.remove(old)
                size=OxmlElement('w:'+tag);size.set(qn('w:val'),'28');rp.append(size)

# Remove inherited whitespace and keep each three-line signer block together.
for p in list(document.paragraphs):
    if not p.text.strip() and not p._p.xpath('.//w:drawing|.//w:br|./w:pPr/w:sectPr'):
        p._p.getparent().remove(p._p)
for p in document.paragraphs:
    if not p.text.startswith('ลงชื่อ '):continue
    p.paragraph_format.space_before=Pt(18)
    p.paragraph_format.space_after=Pt(0)
    p.paragraph_format.page_break_before=False
    p.paragraph_format.keep_with_next=True
    p.paragraph_format.keep_together=True
    following=p._p.getnext()
    for index in range(2):
        if following is None or following.tag!=qn('w:p'):break
        line=Paragraph(following,document)
        line.paragraph_format.space_before=Pt(0)
        line.paragraph_format.space_after=Pt(0)
        line.paragraph_format.page_break_before=False
        line.paragraph_format.keep_with_next=index==0
        line.paragraph_format.keep_together=True
        following=following.getnext()
    # Keep the director's comment lines with the director's signature.
    previous=p._p.getprevious()
    while previous is not None and previous.tag==qn('w:p'):
        line=Paragraph(previous,document)
        if not line.text.strip() or set(line.text.strip())<=set('.\n\t '):
            line.paragraph_format.keep_with_next=True
            line.paragraph_format.keep_together=True
            previous=previous.getprevious()
        else:
            if line.text.strip().startswith('ความคิดเห็น'):line.paragraph_format.keep_with_next=True
            break

document.save(output)
print(output)



