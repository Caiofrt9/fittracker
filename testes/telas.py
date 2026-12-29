# Testa o app no Chrome com banco falso e tira prints (390x844).
# uv run --no-project --with playwright python testes/telas.py PASTA_DOS_PRINTS [parte 1 a 6; sem parte roda tudo]
import sys, json, pathlib, datetime as dt
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).resolve().parent.parent; SAIDA = pathlib.Path(sys.argv[1]); SAIDA.mkdir(parents=True, exist_ok=True)
PARTE = sys.argv[2] if len(sys.argv) > 2 else ""
MIME = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/json"}
PLAN = {0: "mt", 2: "mt", 4: "mt", 1: "mu", 3: "mu", 5: "mu"}  # weekday() do Python: 0 = segunda

def historico(ate):
    b = {"treinos": [{"id": "v1", "data": "2026-11-02", "tipo": "mu", "nota": "treino leve"}], "pesagens": [{"id": "p1", "data": "2026-11-01", "kg": 114.5}], "config": [{"user_id": "u", "meta_kg": 80}], "rotinas": [], "series": []}
    d, n = dt.date(2026, 12, 28), 0
    while d < ate:
        if d.weekday() in PLAN and d != dt.date(2027, 1, 6):
            t = PLAN[d.weekday()]; b["treinos"].append({"id": f"h{n}", "data": str(d), "tipo": t, "nota": "bom" if n % 2 else None, "duracao_seg": 2400})
            if t == "mu":
                for k, (ex, r) in enumerate([("Barra pronada", 4 + n // 4), ("Flexão", 12 + n // 3), ("Rosca direta", 10)]):
                    for s in range(4): b["series"].append({"id": f"s{n}{k}{s}", "treino_id": f"h{n}", "exercicio": ex, "ordem": k, "serie": s + 1, "reps": r, "segundos": None, "carga_kg": None, "tipo_serie": "N"})
            n += 1
        d += dt.timedelta(1)
    b["pesagens"].append({"id": "p2", "data": "2027-01-03", "kg": 112.8})
    return b

with sync_playwright() as p:
    nav = p.chromium.launch(channel="chrome"); erros = []
    def abrir(quando, banco=None, largura=390, calmo=False, antes="", tela="#vApp"):
        c = nav.new_context(viewport={"width": largura, "height": 844}, device_scale_factor=2, service_workers="block", timezone_id="America/Sao_Paulo", locale="pt-BR", reduced_motion="reduce" if calmo else "no-preference")
        def rota(r):
            u = r.request.url
            if "supabase.min.js" in u: return r.fulfill(body=(RAIZ / "testes/banco-falso.js").read_text("utf-8"), content_type="text/javascript")
            if u.startswith("http://app.test/"):
                f = RAIZ / "app" / (u.split("app.test/")[1].split("?")[0] or "index.html")
                return r.fulfill(body=f.read_bytes(), content_type=MIME[f.suffix] + ("; charset=utf-8" if f.suffix not in (".png", ".webp") else "")) if f.exists() else r.fulfill(status=404)
            return r.continue_() if "fonts.g" in u else r.abort()
        c.route("**/*", rota); g = c.new_page(); g.set_default_timeout(10000)
        g.on("pageerror", lambda e: erros.append(str(e))); g.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
        g.clock.install(time=dt.datetime.fromisoformat(quando + "T18:00:00-03:00"))
        if banco: g.add_init_script("window.BANCO=" + json.dumps(banco))
        if antes: g.add_init_script(antes)
        g.goto("http://app.test/"); g.wait_for_selector(tela + ":not([hidden])"); g.clock.run_for(300); return g
    def print_(g, nome, inteira=True): g.clock.run_for(3500) if nome.startswith("fest") else None; g.wait_for_timeout(400); g.screenshot(path=SAIDA / (nome + ".png"), full_page=inteira, timeout=30000)
    def cabe(g, onde): assert g.evaluate("document.documentElement.scrollWidth<=innerWidth"), "transbordou: " + onde
    txt = lambda g, s: g.inner_text(s)
    def por(g, botao, *nomes):  # escolhe exercícios na tela de busca
        g.click(botao)
        for n in nomes: g.fill("#pkBusca", n); g.locator(f'.pk-i[data-n="{n}"] .pk-b').first.click()
        g.click("#pkOk"); assert g.is_hidden("#pk")

    if PARTE in ("", "1"):
        # 1. dia zero: tudo zerado, um toque marca e comemora
        g = abrir("2026-12-28"); assert txt(g, "#jNivel") == "1" and txt(g, "#jSeq") == "0" and "comece" in txt(g, "#jSeqMsg"); print_(g, "1-inicio-zerado")
        g.click("#hGo"); g.wait_for_selector("#fest:not([hidden])"); g.clock.run_for(3500); assert txt(g, "#fXp") == "+90 pontos", txt(g, "#fXp"); print_(g, "fest-1", False)
        g.click("#fOk"); assert g.is_hidden("#fest") and txt(g, "#jSeq") == "1" and txt(g, "#jSeqT") == "treino seguido" and "garantido" in txt(g, "#jSeqMsg") and "feito" in txt(g, "#hHoje")
        # nenhum dia antes do início aparece como falta (o banco falso tem treino em 02/11)
        g2 = abrir("2026-12-30", historico(dt.date(2026, 12, 28))); assert g2.locator("#hWeek .faltou").count() == 2; g2.click("#tabs [data-tab=tabCal]")
        assert g2.locator("#cGrid .faltou .d").all_inner_texts() == ["28", "29"], g2.locator("#cGrid .faltou .d").all_inner_texts(); print_(g2, "11-calendario-dezembro")
        g2.evaluate("document.querySelector('#cPrev,#cAnt,[aria-label*=nterior]').click()"); assert g2.locator("#cGrid .faltou").count() == 0
        # apagar devolve os pontos
        g.click("#hGo"); g.click("#mkFeitos [data-del]"); g.click("#mkFeitos [data-del]"); g.wait_for_function("BANCO.treinos.length===0"); g.wait_for_timeout(200); g.click("#mkFechar"); assert txt(g, "#jSeq") == "0"; assert g.is_hidden("#fest")
        # falha de rede: não comemora
        g.evaluate("window.FALHAR=1"); g.click("#hGo"); g.wait_for_timeout(300); assert g.is_hidden("#fest") and "Não salvou" in txt(g, "#toast")
        # marcar pela janela, com nota: missão de nota
        g.evaluate("window.FALHAR=0"); g.click("#fab"); g.click("#fmMarcar"); g.fill("#mkNota", "suei muito"); g.click("#mkSalvar"); g.wait_for_selector("#fest:not([hidden])"); g.clock.run_for(3500); g.click("#fOk")
        # pesagem
        g.click("#fab"); g.click("#fmPeso"); g.fill("#pKg", "113,8"); g.click("#fPeso .go"); g.wait_for_selector("#fest:not([hidden])"); assert "Pesagem da semana" in txt(g, "#fItens"); g.keyboard.press("Escape"); assert g.is_hidden("#fest")

    if PARTE in ("", "2"):
        # 2. treino ao vivo completo no meio do jogo
        g = abrir("2027-01-14", historico(dt.date(2027, 1, 14))); cabe(g, "início"); assert txt(g, "#jSeq") == "14" and "chegar a 15" in txt(g, "#jSeqMsg") and g.locator("#jSeqD .ok").count() == 7; print_(g, "2-inicio-em-jogo"); xp0 = txt(g, "#gXp") if g.is_visible("#gXp") else None
        assert g.locator("#hWeek .faltou").count() == 0
        g.click("#jCard"); cabe(g, "jornada"); assert g.locator("#gCh .carta").count() == 12 and g.locator("#gCh .agora").count() + g.locator("#gCh .ok").count() >= 1; print_(g, "3-jornada")
        g.click("#tabs [data-tab=tabTreino]"); g.click("#hubVazio"); por(g, "#sAdd", "Barra pronada")
        g.locator("#sExs .sx:not(.h) input").nth(1).fill("30"); g.click("#sExs .ck"); g.click("#sFinalizar"); g.wait_for_selector("#fest:not([hidden])"); assert "Recorde: Barra pronada" in txt(g, "#fItens"); print_(g, "fest-2", False); g.click("#fOk"); assert g.is_visible("#tabHome")
        # registro rápido (edição): sem ganho não comemora
        g.click("#tabs [data-tab=tabCal]"); g.click("#cDia [data-ed]"); g.click("#tSalvar"); g.wait_for_timeout(400); assert g.is_hidden("#fest") and g.is_visible("#tabHome")
        # som desligado fica salvo
        g.click("#fab"); g.click("#fmAjustes"); assert g.is_checked("#ajSom"); g.uncheck("#ajSom"); assert g.evaluate("localStorage.ft_som") == "0"; print_(g, "4-ajustes")
    if PARTE in ("", "3"):
        # semana com escudo usado
        g = abrir("2027-01-07", historico(dt.date(2027, 1, 7))); assert g.locator("#hWeek .coberto").count() == 1, "escudo não apareceu"
        # senha: esqueci, link do e-mail e troca em Ajustes
        g = abrir("2026-12-28", antes="window.SEMLOGIN=1", tela="#vAuth"); g.click("#aEsqueci"); assert "Escreva seu e-mail" in txt(g, "#aMsg"); g.fill("#aEmail", "teste@exemplo.com"); g.click("#aEsqueci"); g.wait_for_function("window.PEDIU"); assert g.evaluate("PEDIU") == ["teste@exemplo.com", "http://app.test/"]; assert "link chega" in txt(g, "#aMsg"); print_(g, "12-esqueci")
        g = abrir("2026-12-28", antes="window.RECUPERAR=1"); g.wait_for_selector("#tabAj:not([hidden])"); assert "senha nova" in txt(g, "#nMsg"); g.fill("#nSenha", "teste-123"); g.fill("#nSenha2", "teste-124"); g.click("#nGo"); assert "diferentes" in txt(g, "#nMsg") and not g.evaluate("window.SENHA")
        g.evaluate("window.ERRO_SENHA={code:'same_password',message:'x'}"); g.fill("#nSenha2", "teste-123"); g.click("#nGo"); g.wait_for_function("window.SENHA"); g.wait_for_timeout(100); assert "atual" in txt(g, "#nMsg"); g.evaluate("window.ERRO_SENHA=null"); g.click("#nGo"); g.wait_for_timeout(200); assert "Senha trocada" in txt(g, "#nMsg") and g.input_value("#nSenha") == ""; cabe(g, "senha"); print_(g, "13-trocar-senha")
        # criar conta entra na hora, sem confirmar e-mail, e leva os treinos guardados no aparelho
        loc = {"config": [{"meta_kg": 79}], "pesagens": [{"id": "p", "data": "2026-11-25", "kg": 115.7}], "treinos": [{"id": "a", "data": "2026-12-01", "tipo": "mu", "nota": "x", "duracao_seg": 60}, {"id": "b", "data": "2026-12-28", "tipo": "mt"}], "series": [{"id": "s", "treino_id": "a", "exercicio": "Flexão", "ordem": 0, "serie": 1, "reps": 10, "tipo_serie": "N"}], "rotinas": [{"id": "r", "nome": "Treino de Costa", "ordem": 0, "exercicios": []}]}
        ini = "window.SEMLOGIN=1;window.BANCO={treinos:[],pesagens:[],config:[],rotinas:[],series:[]};if(!localStorage.ft_banco_enviado)localStorage.ft_banco=" + json.dumps(json.dumps(loc))
        g = abrir("2026-12-28", antes=ini, tela="#vAuth"); g.click("#authTabs [data-m=up]"); g.fill("#aEmail", "teste@exemplo.com"); g.fill("#aPass", "teste-123"); g.evaluate("window.FALHAR='insert series'"); g.click("#aGo"); g.wait_for_selector("#vApp:not([hidden])"); g.wait_for_function("document.querySelector('#toast').textContent.includes('Ainda não')"); assert g.evaluate("!!localStorage.ft_banco")
        g.evaluate("window.FALHAR=0"); g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_function("localStorage.ft_banco_enviado"); g.wait_for_timeout(300); assert g.evaluate("[BANCO.treinos.length,BANCO.series.length,BANCO.rotinas.length,BANCO.pesagens.length,BANCO.config[0].meta_kg]") == [2, 1, 1, 1, 79]; assert g.evaluate("BANCO.series[0].treino_id===BANCO.treinos.find(t=>t.data==='2026-12-01').id") and txt(g, "#jSeq") == "1"
        # e-mail que já tem conta avisa; login de conta apagada volta para a entrada
        g = abrir("2026-12-28", antes="window.SEMLOGIN=1;window.SENHA_ERRADA=1", tela="#vAuth"); g.click("#authTabs [data-m=up]"); g.fill("#aEmail", "teste@exemplo.com"); g.fill("#aPass", "teste-123"); g.click("#aGo"); g.wait_for_function("document.querySelector('#aMsg').textContent.includes('já tem conta')")
        g = abrir("2026-12-28", antes="window.CONTA_APAGADA=1", tela="#vAuth"); assert g.is_hidden("#vApp")
        # domingo, tela estreita, animação reduzida
        g = abrir("2027-01-17", historico(dt.date(2027, 1, 17)), 320, True); assert txt(g, "#hHoje") == "Descanso" and "segura" in txt(g, "#jSeqMsg"); cabe(g, "320 início"); print_(g, "5-domingo-320"); g.click("#jCard"); cabe(g, "320 jornada")
        # domingo é folga: nunca aparece como falta no calendário
        g.click("#tabs [data-tab=tabCal]"); assert g.locator("#cGrid .faltou .d").all_inner_texts() == ["6"], g.locator("#cGrid .faltou .d").all_inner_texts()
        # editar: se a internet cair ao gravar, as séries antigas continuam; depois salva sem perder o aquecimento
        b = historico(dt.date(2027, 1, 14)); b["series"][0]["tipo_serie"] = "A"; tid = b["series"][0]["treino_id"]; dia = next(t["data"] for t in b["treinos"] if t["id"] == tid); g = abrir(dia, b); n = "BANCO.series.filter(s=>s.treino_id==='%s')" % tid
        g.click("#tabs [data-tab=tabCal]"); g.click("#cDia [data-ed]"); g.evaluate("window.FALHAR='insert series'"); g.click("#tSalvar"); g.wait_for_selector("#toast:not([hidden])"); assert "Não salvou" in txt(g, "#toast") and g.evaluate(n + ".length") == 12
        g.evaluate("window.FALHAR=0"); g.click("#tSalvar"); g.wait_for_selector("#tabHome:not([hidden])"); assert g.evaluate(n + ".length") == 12 and g.evaluate(n + ".filter(s=>s.tipo_serie==='A').length") == 1 and g.evaluate("BANCO.treinos.find(t=>t.id==='%s').duracao_seg" % tid) == 2400
        # mudar a data para um dia que já tem o mesmo tipo de treino não passa por cima dele
        antes = g.evaluate("BANCO.series.length"); g.click("#tabs [data-tab=tabCal]"); g.click("#cDia [data-ed]"); g.fill("#tData", "2027-01-02"); g.click("#tSalvar"); g.wait_for_timeout(300); assert "Já existe" in txt(g, "#toast") and g.evaluate("BANCO.series.length") == antes
        # treino ao vivo: falha ao salvar as séries, tentar de novo funciona e não duplica
        g = abrir("2027-01-14", historico(dt.date(2027, 1, 14))); q = "BANCO.series.length"; antes = g.evaluate(q); g.click("#tabs [data-tab=tabTreino]"); g.click("#hubVazio"); por(g, "#sAdd", "Flexão"); g.locator("#sExs .sx:not(.h) input").nth(1).fill("5"); g.click("#sExs .ck")
        g.evaluate("window.FALHAR='insert series'"); g.click("#sFinalizar"); g.wait_for_timeout(400); assert "continua aqui" in txt(g, "#toast") and g.is_visible("#tSessao"); g.evaluate("window.FALHAR=0"); g.click("#sFinalizar"); g.wait_for_selector("#fest:not([hidden])"); assert g.evaluate(q) == antes + 1 and g.evaluate("BANCO.treinos.filter(t=>t.data==='2027-01-14').length") == 1
        # abre com os últimos dados mesmo sem conexão com o banco
        g.click("#fOk"); g.add_init_script("window.FALHAR=1"); g.reload(); g.wait_for_selector("#vApp:not([hidden])"); g.wait_for_timeout(300); assert txt(g, "#jSeq") == "15", txt(g, "#jSeq")
    if PARTE in ("", "4"):
        # ilustrações: rotinas, treino ao vivo, editor, evolução e janela com a imagem grande
        ex = lambda n: {"nome": n, "unid": "reps", "descanso": 90, "nota": "", "sets": [{"tipo": "N", "alvo": 10, "kg": None}] * 2}
        for larg in (390, 320):
            b = historico(dt.date(2027, 1, 14)); b["rotinas"] = [{"id": "r1", "nome": "Treino de Costa", "ordem": 0, "exercicios": [ex("Barra supinada"), ex("Treino argolas"), ex("Remada argola aberta")]}, {"id": "r2", "nome": "Treino de Flexão", "ordem": 1, "exercicios": [ex("Flexão"), ex("Flexão Aberta"), ex("Flexão Diamante")]}, {"id": "r3", "nome": "Treino de Perna", "ordem": 2, "exercicios": [ex("Agachamento"), ex("Passada"), ex("Agachamento Búlgaro")]}]
            g = abrir("2027-01-14", b, larg); g.click("#tabs [data-tab=tabTreino]"); g.wait_for_timeout(300); assert g.locator(".rot img").count() == 3 and g.locator(".rot-capa").nth(0).get_attribute("src") == "exercicios/capa-costas.webp"; cabe(g, "rotinas"); print_(g, f"6-rotinas-{larg}")
            g.locator(".rot .go").nth(0).click(); assert g.locator("#sExs button.fig").count() == 2 and g.locator("#sExs .ex").count() == 3; cabe(g, "ao vivo"); print_(g, f"7-ao-vivo-{larg}")
            g.locator("#sExs .fig").nth(0).click(); assert txt(g, "#figT") == "Barra supinada" and "bíceps" in txt(g, "#figAlvo"); g.wait_for_function("figImg.complete&&figImg.naturalWidth>0"); cabe(g, "imagem grande"); print_(g, f"8-imagem-{larg}", False)
            g.keyboard.press("Escape"); assert g.is_hidden("#figS"); assert g.is_hidden(".tabs") and g.is_hidden(".top")
            assert g.evaluate("[...document.images].filter(i=>i.offsetParent).every(i=>i.complete&&i.naturalWidth)")
        g = abrir("2027-01-14", b); g.click("#tabs [data-tab=tabTreino]"); g.locator(".rot .mais").nth(2).click(); g.click("#mnB button:nth-child(1)"); assert g.locator("#rExs button.fig").count() == 3; cabe(g, "editor"); print_(g, "9-editor"); g.click("#rCancelar"); g.click("#fab"); g.click("#fmMarcar"); g.click("#mkDetalhar"); g.locator("#tTipo [data-t=mu]").click(); por(g, "#tAdd", "Mergulho nas argolas"); assert g.locator("#tExs .fig").count() == 1; cabe(g, "registro rápido"); print_(g, "10-registro")
    if PARTE in ("", "5"):
        # cardio: à parte do treino, não mexe na sequência; muay thai já conta
        b = historico(dt.date(2027, 1, 14)); b["cardios"] = [{"id": "k1", "data": "2027-01-09", "tipo": "corrida", "minutos": 22, "km": 1.8}]
        g = abrir("2027-01-14", b); assert "Extra" in txt(g, "#kMsg") and "1,8 km" in txt(g, "#kKm") and txt(g, "#kSem") == "2 dias na semana", txt(g, "#kSem"); cabe(g, "cardio")
        g.click("#kBts button:nth-child(1)"); assert g.is_hidden("#kdKmL") and g.is_hidden("#kdApagar"); g.click("#kdSalvar"); assert "quantos minutos" in txt(g, "#toast"); g.fill("#kdMin", "7,5"); g.click("#kdSalvar"); assert "inteiro" in txt(g, "#toast") and g.evaluate("BANCO.cardios.length") == 1
        g.fill("#kdMin", "10"); g.evaluate("window.FALHAR='upsert cardios'"); g.click("#kdSalvar"); g.wait_for_timeout(200); assert "Não salvou" in txt(g, "#toast") and g.is_visible("#kd"); g.evaluate("window.FALHAR=0"); g.click("#kdSalvar"); g.wait_for_selector("#fest:not([hidden])"); g.clock.run_for(3500); assert txt(g, "#fXp") == "+20 pontos", txt(g, "#fXp"); g.click("#fOk")
        assert txt(g, "#jSeq") == "14" and "chegar a 15" in txt(g, "#jSeqMsg") and txt(g, "#kSem") == "3 dias na semana" and "10 min" in txt(g, "#kBts")
        g.click("#kBts button:nth-child(2)"); g.fill("#kdMin", "35"); g.fill("#kdKm", "5,2"); print_(g, "14-cardio-janela", False); g.click("#kdSalvar"); g.wait_for_selector("#fest:not([hidden])"); assert "5 km" in txt(g, "#fNovas"); g.click("#fOk"); assert "Conseguiu" in txt(g, "#kKm"); print_(g, "15-cardio-feito")
        g.click("#kBts button:nth-child(2)"); assert g.input_value("#kdKm") == "5,2"; g.click("#kdApagar"); g.click("#kdApagar"); g.wait_for_function("BANCO.cardios.length===2"); g.wait_for_timeout(200); assert "1,8 km" in txt(g, "#kKm")
        # calendário: marcar cardio em dia passado continua sendo dia sem treino
        g.click("#tabs [data-tab=tabCal]"); g.locator("#cGrid .day", has=g.locator(".d", has_text="6")).first.click(); assert "Nenhum treino" in txt(g, "#cDia"); g.click("#cCardio"); g.fill("#kdMin", "8"); g.click("#kdSalvar"); g.wait_for_selector("#fest:not([hidden])"); g.click("#fOk"); assert "8 min" in txt(g, "#cDia") and g.locator("#cGrid .faltou").count() == 1; print_(g, "16-cardio-calendario")
        # dia de muay thai: marcar o treino completa o cardio; telas vazia e estreita
        g = abrir("2026-12-28", None, 320); cabe(g, "cardio 320"); assert "já vale" in txt(g, "#kMsg") and "nenhuma" in txt(g, "#kKm"); g.click("#hGo"); g.wait_for_selector("#fest:not([hidden])"); g.click("#fOk"); assert "Feito com o muay thai" in txt(g, "#kMsg"); g.click("#kBts button"); cabe(g, "janela 320")
        g = abrir("2026-12-29", {**historico(dt.date(2026, 12, 28)), "cardios": [{"id": "k", "data": "2026-12-28", "tipo": "corrida", "minutos": 20, "km": 1.5}, {"id": "j", "data": "2026-12-29", "tipo": "corda", "minutos": 10, "km": None}]}); print_(g, "17-cardio-inicio"); g.locator(".cardio").screenshot(path=SAIDA / "18-cartao.png", style="nav,#tabs,#fab{visibility:hidden}")
        # objetivos de força: confirma tocando, 10 barras só depois das 5
        for larg in (320, 390):
            g = abrir("2027-01-14", historico(dt.date(2027, 1, 14)), larg); b = lambda n: g.locator("#oLista button").nth(n); cabe(g, "objetivos"); assert txt(g, "#oN") == "0 de 3" and b(1).is_disabled() and b(2).is_enabled()
            g.locator("#oLista").scroll_into_view_if_needed(); print_(g, f"30-objetivos-{larg}", False); b(0).click(); print_(g, f"31-objetivo-confirma-{larg}", False); g.click("#mnB .sair"); assert g.evaluate("BANCO.objetivos.length") == 0
            g.evaluate("window.FALHAR='upsert objetivos'"); b(0).click(); g.click("#mnB .sim"); g.wait_for_timeout(200); assert "Não salvou" in txt(g, "#toast") and txt(g, "#oN") == "0 de 3"; g.evaluate("window.FALHAR=0")
            b(0).click(); g.click("#mnB .sim"); g.wait_for_selector("#fest:not([hidden])"); g.clock.run_for(3500); assert txt(g, "#fXp") == "+100 pontos" and "Saiu do chão" in txt(g, "#fNovas"); print_(g, f"fest-objetivo-{larg}", False); g.click("#fOk"); assert txt(g, "#oN") == "1 de 3" and b(1).is_enabled(); print_(g, f"32-objetivo-feito-{larg}", False)
            b(1).click(); g.click("#mnB .sim"); g.wait_for_selector("#fest:not([hidden])"); g.click("#fOk"); assert txt(g, "#oN") == "2 de 3"; b(0).click(); g.click("#mnB .danger"); g.wait_for_function("BANCO.objetivos.length===0"); g.wait_for_timeout(200); assert txt(g, "#oN") == "0 de 3" and b(1).is_disabled()
    if PARTE in ("", "6"):
        # criar rotina, escolher exercícios e treino ao vivo nas telas cheias
        for larg in (390, 320):
            g = abrir("2027-01-14", historico(dt.date(2027, 1, 14)), larg); g.click("#tabs [data-tab=tabTreino]"); cabe(g, "hub"); g.click("#hubNova"); assert txt(g, "#rTit") == "Criar rotina" and g.is_visible("#rVazio") and g.is_hidden(".tabs"); cabe(g, "rotina vazia"); print_(g, f"20-criar-rotina-{larg}", False)
            g.click("#rSalvar"); assert "nome" in txt(g, "#toast"); g.fill("#rNome", "Treino de Peito"); g.click("#rSalvar"); assert "pelo menos um" in txt(g, "#toast")
            g.click("#rAdd"); assert "Exercícios recentes" in txt(g, "#pkLista") and g.is_hidden("#pkOkBox"); g.wait_for_timeout(200); g.clock.run_for(3000); cabe(g, "escolher"); print_(g, f"21-escolher-{larg}", False)
            g.select_option("#pkMusc", "peito"); assert g.locator(".pk-i").count() == 3; g.select_option("#pkEquip", "argolas"); assert g.locator(".pk-i").count() == 1; g.select_option("#pkMusc", ""); g.select_option("#pkEquip", "")
            g.fill("#pkBusca", "bulgaro"); assert g.locator(".pk-i").count() == 1; g.fill("#pkBusca", "push up"); assert "Flexão" in txt(g, "#pkLista"); g.fill("#pkBusca", "xyz"); assert "Nenhum" in txt(g, "#pkLista"); g.fill("#pkBusca", "")
            g.locator('.pk-i[data-n="Flexão"] .pk-b').first.click(); assert g.locator(".pk-i.sel").count() == 2  # aparece em recentes e em todos
            g.locator('.pk-i[data-n="Flexão diamante"] .pk-b').click(); g.locator('.pk-i[data-n="Flexão diamante"] .pk-info').click(); assert txt(g, "#figT") == "Flexão diamante"; g.keyboard.press("Escape"); assert g.is_visible("#pk") and g.is_hidden("#figS")
            g.fill("#pkBusca", "Isometria na parede"); g.click("#pkCriar"); assert g.input_value("#crNome") == "Isometria na parede"; g.click("#crUnid [data-u=seg]"); g.click("#cr [type=submit]"); assert txt(g, "#pkOk") == "Adicionar 3 exercícios"; g.fill("#pkBusca", "flex"); print_(g, f"22-escolhidos-{larg}", False); g.click("#pkOk")
            assert g.locator("#rExs .ex").count() == 3 and "SEGUNDOS" in txt(g, "#rExs .ex:nth-child(3)").upper(); e = g.locator("#rExs .ex").nth(0); e.locator("input[type=number]").nth(0).fill("12"); e.locator(".tag").nth(0).click(); g.click("#mnB button:nth-child(2)"); assert e.locator(".tag").all_inner_texts() == ["A", "1", "2"]
            e.locator(".tag").nth(2).click(); g.click("#mnB .danger"); assert e.locator(".tag").count() == 2; e.locator(".mais-serie").click(); assert e.locator(".tag").count() == 3; e.locator(".mais").click(); print_(g, f"23-menu-{larg}", False); g.locator("#mnB button", has_text="Descer").click(); assert txt(g, "#rExs .ex:nth-child(2) .ex-n") == "Flexão"
            g.locator("#rExs .pil", has_text="Nota").nth(1).click(); g.locator("#rExs .pils input").nth(1).fill("descer devagar"); cabe(g, "editor"); print_(g, f"24-rotina-{larg}")
            g.click("#rCancelar"); assert g.is_visible("#mn"); g.click("#mnB .sair"); g.click("#rSalvar"); g.wait_for_selector("#tHub:not([hidden])"); r = g.evaluate("BANCO.rotinas[0]"); assert [x["nome"] for x in r["exercicios"]] == ["Flexão diamante", "Flexão", "Isometria na parede"] and r["exercicios"][2]["unid"] == "seg" and r["exercicios"][1]["sets"][0] == {"tipo": "A", "alvo": 12, "kg": None}, r
            # começa pela rotina, marca séries, minimiza, volta e conclui sem fazer tudo
            g.click(".rot .go"); assert txt(g, "#sResumo") == "0/9"; f = g.locator("#sExs .ex").nth(1); assert f.locator(".prev").nth(0).inner_text().startswith("x ") and f.locator(".pils input").input_value() == "descer devagar"
            f.locator(".pils input").fill("ombro cansou"); f.locator(".ck").nth(0).click(); f.locator(".ck").nth(1).click(); assert txt(g, "#sResumo") == "2/9" and g.is_visible("#restBar"); cabe(g, "ao vivo"); g.clock.run_for(3000); g.evaluate("scrollTo(0,0)"); print_(g, f"25-treino-{larg}", False)
            g.click("#restPular"); g.click("#sMin"); assert g.is_visible("#tabHome") and g.is_visible(".tabs") and g.is_visible("#sessBanner"); g.click("#sessBanner"); assert g.is_visible("#sExs") and g.is_hidden(".tabs"); g.click("#sRelogio"); g.click("#mnB button:nth-child(1)"); assert g.is_visible("#restBar"); g.click("#restPular")
            g.click("#sConfig"); g.fill("#sData", "2027-01-06"); g.fill("#sNota", "pesado"); g.click("#scOk"); assert "6 de janeiro" in txt(g, "#sDiaAviso"); g.evaluate("scrollTo(0,1e6)"); print_(g, f"26-treino-fim-{larg}", False)
            g.click("#sFinalizar"); assert "2 de 9" in txt(g, "#mnT"); g.click("#mnB .sim"); g.wait_for_selector("#tabHome:not([hidden])"); g.wait_for_function("BANCO.treinos.some(t=>t.data==='2027-01-06')"); assert g.evaluate("BANCO.treinos.find(t=>t.data==='2027-01-06').nota") == "Treino de Peito — pesado — Flexão: ombro cansou"; assert g.is_visible(".tabs")
            if g.is_visible("#fest"): g.click("#fOk")
            # duplicar, apagar com confirmação, lista de exercícios e descartar
            g.click("#tabs [data-tab=tabTreino]"); g.click(".rot .mais"); g.locator("#mnB button", has_text="Duplicar").click(); g.click("#rSalvar"); g.wait_for_function("document.querySelectorAll('.rot').length===2"); g.locator(".rot .mais").nth(1).click(); g.click("#mnB .danger"); assert g.evaluate("BANCO.rotinas.length") == 2; g.click("#mnB .danger"); g.wait_for_function("BANCO.rotinas.length===1&&document.querySelectorAll('.rot').length===1")
            g.click("#hubExs"); g.locator(".pk-b").first.click(); assert g.is_visible("#figS"); g.keyboard.press("Escape"); g.click("#pkSair"); assert g.is_visible("#tHub"); g.click("#hubVazio"); assert g.is_visible("#sVazio"); g.click("#sDescartar"); g.click("#mnB .danger"); assert g.is_visible("#tHub") and g.evaluate("localStorage.ft_sessao") is None
    print("erros de console:", erros); assert not erros; print("OK")
