"""Generates docs/diagrams/erd.mmd and docs/DATA_DICTIONARY.md from prisma/schema.prisma.
Run: python3 scripts/gen-docs.py"""
import re

src = open("prisma/schema.prisma").read()
enums = set(re.findall(r"^enum (\w+)", src, re.M))
bodies = {m.group(1): m.group(2) for m in re.finditer(r"^model (\w+) \{(.*?)^\}", src, re.M | re.S)}
models = {}
for name, body in bodies.items():
    fields = []
    for line in body.split("\n"):
        line = line.strip()
        if not line or line.startswith("//") or line.startswith("@@"):
            continue
        parts = line.split(None, 2)
        if len(parts) >= 2:
            fields.append((parts[0], parts[1], parts[2] if len(parts) > 2 else ""))
    models[name] = fields
names = set(models)
base = lambda t: t.rstrip("?").replace("[]", "")

rels = set()
for m, fields in models.items():
    for fname, ftype, attrs in fields:
        if base(ftype) in names and "@relation(fields" in attrs:
            rels.add((base(ftype), m, ftype.endswith("?"), re.search(r"fields: \[(\w+)\]", attrs).group(1)))
fkset = {(m, fk) for _, m, _, fk in rels}

mm = ["erDiagram"]
for t, m, opt, fk in sorted(rels):
    mm.append(f'    {t} {"|o" if opt else "||"}--o{{ {m} : "{fk}"')
types = {"String": "string", "Int": "int", "Boolean": "boolean", "DateTime": "datetime", "Decimal": "decimal", "Json": "json"}
for m, fields in models.items():
    mm.append(f"    {m} {{")
    for fname, ftype, attrs in fields:
        b = base(ftype)
        if b in names:
            continue
        key = " PK" if "@id" in attrs else " FK" if (m, fname) in fkset else ""
        mm.append(f"        {types.get(b, 'enum' if b in enums else b.lower())} {fname}{key}")
    mm.append("    }")
open("docs/diagrams/erd.mmd", "w").write("\n".join(mm) + "\n")

# Smaller diagrams that stay readable on a page (the full ERD is for zooming).
GROUPS = {
    "erd-people": ["Business", "User", "BusinessMembership", "Customer", "Supplier", "AuditLog", "Notification"],
    "erd-ledger": ["Business", "Customer", "Supplier", "Product", "Invoice", "InvoiceItem", "Payment", "Income", "ExpenseCategory", "Expense", "Transaction"],
    "erd-reconciliation": ["Business", "Transaction", "BankStatementImport", "BankStatementRecord", "Reconciliation", "ReconciliationMatch"],
}
for gname, members in GROUPS.items():
    g = ["erDiagram"]
    for t, m, opt, fk in sorted(rels):
        if t in members and m in members:
            g.append(f'    {t} {"|o" if opt else "||"}--o{{ {m} : "{fk}"')
    for m in members:
        g.append(f"    {m} {{")
        for fname, ftype, attrs in models[m]:
            b = base(ftype)
            if b in names:
                continue
            key = " PK" if "@id" in attrs else " FK" if (m, fname) in fkset else ""
            g.append(f"        {types.get(b, 'enum' if b in enums else b.lower())} {fname}{key}")
        g.append("    }")
    open(f"docs/diagrams/{gname}.mmd", "w").write("\n".join(g) + "\n")

out = ["# Data dictionary", "",
       "Generated from `prisma/schema.prisma` by `scripts/gen-docs.py`. Money columns are `Decimal(14,2)` (naira, two decimal places). Ids are `cuid` strings. Times are stored in UTC and shown in Africa/Lagos.", ""]
for m, fields in models.items():
    out += [f"## {m}", "", "| Column | Type | Notes |", "| --- | --- | --- |"]
    for fname, ftype, attrs in fields:
        if base(ftype) in names:
            continue
        notes = []
        if "@id" in attrs: notes.append("primary key")
        if "@unique" in attrs: notes.append("unique")
        d = re.search(r"@default\((.*?)\)(?:\s|$)", attrs)
        if d: notes.append("default " + d.group(1).replace("|", "\\|"))
        if (m, fname) in fkset: notes.append("foreign key")
        if ftype.endswith("?"): notes.append("optional")
        db = re.search(r"@db\.(\w+(?:\([^)]*\))?)", attrs)
        out.append(f"| {fname} | {ftype}{f' ({db.group(1)})' if db else ''} | {', '.join(notes)} |")
    uq = re.findall(r"@@unique\(\[([^\]]*)\]", bodies[m])
    if uq: out += ["", "Unique together: " + "; ".join(f"({u})" for u in uq)]
    out.append("")
out += ["## Enums", ""]
for e in re.finditer(r"^enum (\w+) \{(.*?)^\}", src, re.M | re.S):
    vals = [v.strip() for v in e.group(2).split("\n") if v.strip() and not v.strip().startswith("//")]
    out.append(f"- **{e.group(1)}**: " + ", ".join(vals))
open("docs/DATA_DICTIONARY.md", "w").write("\n".join(out) + "\n")
print(len(models), "tables,", len(rels), "relationships,", len(enums), "enums")
