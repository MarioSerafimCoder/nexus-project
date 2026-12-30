"""Gera folhas A4 a partir do CSV piloto, sem dependências externas."""

import csv
from html import escape
from pathlib import Path


PASTA = Path(__file__).resolve().parent


def texto(valor: str) -> str:
    return escape(valor, quote=True)


def carta_html(carta: dict[str, str]) -> str:
    atributos = []
    for campo, rotulo in (
        ("custo_ekhon", "Ekhon"),
        ("ataque", "Ataque"),
        ("vida", "Vida"),
        ("durabilidade", "Durabilidade"),
        ("afinidade", "Favorece"),
    ):
        if carta[campo]:
            atributos.append(f"<span>{rotulo} {texto(carta[campo])}</span>")
    bonus = (
        f'<p class="bonus"><b>Convergência</b> {texto(carta["convergencia"])}</p>'
        if carta["convergencia"]
        else ""
    )
    return f"""<article class="carta">
      <header><small>{texto(carta["id"])} · {texto(carta["tipo"])} · {texto(carta["timbre"])}</small>
      <h2>{texto(carta["nome"])}</h2></header>
      <div class="atributos">{"".join(atributos)}</div>
      <p>{texto(carta["efeito_base"])}</p>{bonus}
      <footer>{texto(carta["momento"])}</footer>
    </article>"""


def main() -> None:
    with (PASTA / "03-cartas-piloto.csv").open(encoding="utf-8-sig", newline="") as arquivo:
        cartas = list(csv.DictReader(arquivo))
    folhas = []
    for inicio in range(0, len(cartas), 9):
        conteudo = "\n".join(carta_html(carta) for carta in cartas[inicio : inicio + 9])
        folhas.append(f'<section class="folha">{conteudo}</section>')
    pagina = """<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aethra — cartas piloto para impressão</title>
<style>
@page { size: A4; margin: 8mm; }
* { box-sizing: border-box; }
body { margin: 0; background: #ddd; color: #151515; font: 9pt/1.24 system-ui, sans-serif; }
.folha { display: grid; grid-template-columns: repeat(3, 63mm);
  grid-auto-rows: 88mm; gap: 2mm; width: 193mm; margin: 8mm auto; }
.carta { background: white; border: 0.35mm solid #37444c; border-radius: 2mm;
  padding: 3mm; display: flex; flex-direction: column; overflow-wrap: anywhere; }
header { border-bottom: 0.25mm solid #aab1b5; padding-bottom: 1.5mm; }
small { font-size: 8pt; }
h2 { font: bold 12pt/1.1 Georgia, serif; margin: 1mm 0 0; }
.atributos { display: flex; flex-wrap: wrap; gap: 1mm 2mm; margin: 2mm 0 0; font-weight: 650; }
p { margin: 2mm 0 0; }
.bonus { border-left: 0.5mm solid #58646b; padding-left: 1.5mm; }
footer { margin-top: auto; padding-top: 1.5mm; font-size: 7.5pt; color: #444; }
@media print {
  body { background: white; }
  .folha { margin: 0; break-after: page; }
  .folha:last-child { break-after: auto; }
}
</style></head><body>
""" + "\n".join(folhas) + "\n</body></html>\n"
    (PASTA / "06-cartas-impressao.html").write_text(pagina, encoding="utf-8")
    print(f"{len(cartas)} cartas geradas em 06-cartas-impressao.html")


if __name__ == "__main__":
    main()
