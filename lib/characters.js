'use strict';
/* Elenco do GeekZS: seis personagens originais mais o elenco multiverso (abaixo, com aviso de fã).
   Esta é a única fonte de dados: wiki, arena e changelog automático leem daqui. */
const GOLPE = { id: 'golpe', nome: 'Golpe', tipo: 'dano', poder: 18, custo: 0, desc: 'Ataque básico. Não gasta energia.' };

/* Os seis personagens originais ficam guardados em LEGACY (fora da arena, da wiki e do ranking). Para voltar, adicione LEGACY em CHARACTERS. */
const LEGACY = [
  {
    id: 'nyx', nome: 'Nyx Glitch', titulo: 'A Fresta do Código', classe: 'Assassina', elemento: 'Glitch', cor: '#FF1493', forma: 'prisma',
    stats: { hp: 90, atk: 78, def: 40, spd: 95, nrg: 100 },
    moves: [
      { id: 'corte-fantasma', nome: 'Corte Fantasma', tipo: 'dano', poder: 30, custo: 20, desc: 'Atravessa o quadro e corta pelas costas.' },
      { id: 'pixel-veneno', nome: 'Pixel Venenoso', tipo: 'queima', poder: 20, custo: 30, desc: 'Deixa pixels corrompidos que causam dano por 3 turnos.' },
      { id: 'erro-404', nome: 'Erro 404', tipo: 'atordoa', poder: 24, custo: 40, chance: 0.5, desc: 'O alvo some por um instante. 50% de chance de perder o próximo turno.' }
    ],
    origem: 'Camada Zero, o espaço entre dois frames', estreia: 'Temporada 1', afiliacao: 'Coletivo Fresta', altura: '1,72 m', peso: 'não medido (varia por frame)',
    lore: [
      'Nyx nasceu de um erro que ninguém corrigiu. Numa atualização antiga do servidor central, um quadro ficou preso entre duas versões do mundo. Ela cresceu nesse intervalo e aprendeu a andar por frestas que os outros nem percebem.',
      'Hoje trabalha como mensageira do Coletivo Fresta. Entrega recados, derruba firewalls por esporte e odeia ser chamada de bug. Prefere "recurso não documentado".'
    ],
    frases: {
      entrada: 'Você me viu? Então já estou atrasada para sumir.',
      ataque: ['Sem aviso, sem log.', 'Compilou? Nem eu.', 'Fique parado, é só um corte.'],
      vitoria: 'Fim da execução. Não deixe rastros.',
      derrota: 'Rollback... eu volto no próximo frame.',
      idle: ['Tem uma fresta ali. E outra ali.', 'Silêncio é só latência bem educada.', 'Não me chame de bug.']
    },
    relacoes: [{ com: 'bastiao', tipo: 'Rivalidade', texto: 'Já passou por todas as portas que Bastião guarda. Ele ainda não perdoou.' }, { com: 'latencia', tipo: 'Parceria', texto: 'Dividem um segredo sobre o frame perdido.' }],
    curiosidades: ['Nunca aparece em duas fotos com o mesmo contorno.', 'Seu nome vem do latim "nyx" (noite), mas ela jura que foi coincidência.', 'É a mais rápida do elenco inicial.']
  },
  {
    id: 'bastiao', nome: 'Bastião Zero', titulo: 'O Firewall Ambulante', classe: 'Tanque', elemento: 'Aço', cor: '#C9006F', forma: 'bloco',
    stats: { hp: 140, atk: 55, def: 85, spd: 30, nrg: 100 },
    moves: [
      { id: 'muralha', nome: 'Muralha de Portas', tipo: 'escudo', poder: 35, custo: 25, desc: 'Ergue um escudo que absorve 35 de dano.' },
      { id: 'martelo-pacote', nome: 'Martelo de Pacotes', tipo: 'dano', poder: 34, custo: 30, desc: 'Um golpe pesado carregado de tráfego.' },
      { id: 'bloqueio-total', nome: 'Bloqueio Total', tipo: 'atordoa', poder: 20, custo: 40, chance: 0.4, desc: 'Fecha todas as portas do alvo. 40% de chance de atordoar.' }
    ],
    origem: 'Portão Norte da Rede Central', estreia: 'Temporada 1', afiliacao: 'Guarda da Rede', altura: '2,10 m', peso: '480 kg de regras',
    lore: [
      'Bastião foi construído para proteger uma única porta. Ficou tantos ciclos de pé que a porta virou parte do corpo, e ele resolveu seguir andando com ela.',
      'Fala devagar e pensa em regras. Se alguém pergunta o que ele protege, responde "tudo o que ainda não foi invadido", e olha para Nyx.'
    ],
    frases: {
      entrada: 'Acesso negado. Mas pode ficar para o espetáculo.',
      ataque: ['Regra número um: não passa.', 'Pacote recusado.', 'Sinto muito. É política da casa.'],
      vitoria: 'Nenhuma brecha foi encontrada. Nenhuma foi permitida.',
      derrota: 'Uma exceção... alguém abriu uma exceção.',
      idle: ['Tudo em ordem.', 'Eu não durmo. Eu monitoro.', 'Cada porta tem uma história.']
    },
    relacoes: [{ com: 'nyx', tipo: 'Rivalidade', texto: 'Ela é a única exceção que ele nunca conseguiu escrever.' }, { com: 'orquidea', tipo: 'Amizade', texto: 'Orquídea planta flores nos cantos que ele protege.' }],
    curiosidades: ['Tem 214 regras gravadas no peito, e ninguém sabe a última.', 'Jamais usou o botão de reiniciar.', 'Chora ferrugem quando perde uma partida.']
  },
  {
    id: 'lumi', nome: 'Lumi Vortex', titulo: 'Cantora de Órbitas', classe: 'Suporte', elemento: 'Luz', cor: '#FF69B4', forma: 'orbe',
    stats: { hp: 95, atk: 70, def: 45, spd: 60, nrg: 120 },
    moves: [
      { id: 'canto-solar', nome: 'Canto Solar', tipo: 'cura', poder: 32, custo: 30, desc: 'Recupera 32 de vida.' },
      { id: 'raio-orbita', nome: 'Raio em Órbita', tipo: 'dano', poder: 32, custo: 25, desc: 'Um feixe que contorna o alvo duas vezes.' },
      { id: 'eclipse', nome: 'Eclipse', tipo: 'dreno', poder: 28, custo: 40, desc: 'Causa dano e devolve metade dele como vida.' }
    ],
    origem: 'Órbita Alta, a estação dos três anéis', estreia: 'Temporada 1', afiliacao: 'Coral das Órbitas', altura: '1,64 m', peso: 'leve como um refrão',
    lore: [
      'Lumi canta para manter estrelas artificiais acesas. Cada nota dela vira uma órbita, e cada órbita sustenta um pedaço do céu da estação.',
      'Quando fica brava, a voz sobe meia oitava e as luzes piscam. Os vizinhos já aprenderam a sair da frente.'
    ],
    frases: {
      entrada: 'Afinando o céu. Podem começar.',
      ataque: ['Fá sustenido, bem forte!', 'Segue a luz, segue.', 'Esse refrão é para você.'],
      vitoria: 'A plateia é toda sua. Eu só emprestei o palco.',
      derrota: 'Desafinei... mas a luz continua.',
      idle: ['Lá, lá, lá, lá...', 'Já ouviu uma estrela respirar?', 'Cada órbita é um verso.']
    },
    relacoes: [{ com: 'kaiju', tipo: 'Amizade improvável', texto: 'Kaiju só dorme ouvindo o canto dela.' }, { com: 'latencia', tipo: 'Discórdia', texto: 'Ele sempre chega depois do refrão.' }],
    curiosidades: ['Tem três anéis que giram em velocidades diferentes.', 'Já cantou um eclipse de verdade.', 'Sua nota favorita é a que ninguém escuta.']
  },
  {
    id: 'kaiju', nome: 'Kaiju Byte', titulo: 'O Faminto de RAM', classe: 'Bruto', elemento: 'Brasa', cor: '#FF5A1F', forma: 'chifre',
    stats: { hp: 130, atk: 85, def: 50, spd: 40, nrg: 100 },
    moves: [
      { id: 'mordida-ram', nome: 'Mordida de RAM', tipo: 'dreno', poder: 30, custo: 30, desc: 'Devora memória do alvo: dano e metade vira vida.' },
      { id: 'sopro-brasa', nome: 'Sopro de Brasa', tipo: 'queima', poder: 24, custo: 30, desc: 'Queima por 3 turnos.' },
      { id: 'pisada-overflow', nome: 'Pisada Overflow', tipo: 'dano', poder: 40, custo: 45, desc: 'O golpe mais forte do elenco. Estoura qualquer buffer.' }
    ],
    origem: 'Vale do Cache Quente', estreia: 'Temporada 1', afiliacao: 'Nenhuma (diz que não precisa)', altura: '2,60 m', peso: '1,2 t de processos zumbis',
    lore: [
      'Kaiju Byte começou como um processo que esqueceu de fechar. Foi comendo memória, crescendo, e hoje é grande demais para qualquer janela.',
      'Parece assustador, mas só quer um canto quentinho e um bom vídeo de música. Fica com ciúmes se ninguém comenta o que ele cozinha.'
    ],
    frases: {
      entrada: 'ROAAAR! ...desculpa, foi o ventilador.',
      ataque: ['Fome de memória!', 'Vai caber na minha boca!', 'Estouro de buffer, amigo!'],
      vitoria: 'Comi tudo! Quer dizer, ganhei.',
      derrota: 'Preciso de mais RAM... só mais um pouquinho.',
      idle: ['Estou só pensando. Faz barulho.', 'Alguém aí tem biscoito?', 'Quente demais, ótimo.']
    },
    relacoes: [{ com: 'lumi', tipo: 'Amizade improvável', texto: 'Ela canta, ele escuta. Os dois fingem que é coincidência.' }, { com: 'orquidea', tipo: 'Conflito', texto: 'Já queimou três canteiros dela, sem querer.' }],
    curiosidades: ['Come 12 GB por refeição.', 'Tem medo de um aviso de "disco cheio".', 'Foi eleito "mais fofo" numa votação interna, e negou até o fim.']
  },
  {
    id: 'orquidea', nome: 'Orquídea.exe', titulo: 'Jardineira do Servidor', classe: 'Controle', elemento: 'Bio', cor: '#FFB3D9', forma: 'flor',
    stats: { hp: 110, atk: 55, def: 60, spd: 55, nrg: 110 },
    moves: [
      { id: 'raiz-prisao', nome: 'Raízes de Cabo', tipo: 'atordoa', poder: 22, custo: 35, chance: 0.5, desc: 'Prende o alvo em cabos vivos. 50% de chance de atordoar.' },
      { id: 'esporo', nome: 'Esporo Tóxico', tipo: 'queima', poder: 26, custo: 30, desc: 'Esporos que causam dano por 3 turnos.' },
      { id: 'broto', nome: 'Broto de Backup', tipo: 'cura', poder: 30, custo: 28, desc: 'Restaura 30 de vida.' }
    ],
    origem: 'Estufa do Servidor 7', estreia: 'Temporada 1', afiliacao: 'Jardim Distribuído', altura: '1,80 m', peso: 'depende da chuva',
    lore: [
      'Orquídea cuida de plantas que crescem em cabos de rede. Rega com café frio e conversa com cada raiz como se fosse um serviço em produção.',
      'Calma até demais. Mas se alguém pisa no canteiro, ela lembra que toda planta tem espinho, e todo espinho tem log.'
    ],
    frases: {
      entrada: 'Bom dia, jardim. Temos visita.',
      ataque: ['Cresce, raiz!', 'Eu só estou regando.', 'Isso aqui é um backup... de você.'],
      vitoria: 'Todo mundo floresce, cada um a seu tempo.',
      derrota: 'As raízes ficam. Eu volto.',
      idle: ['Falta um pouco de sol nesse servidor.', 'Eu regaria isso, mas é um cabo.', 'Cada flor, uma versão.']
    },
    relacoes: [{ com: 'bastiao', tipo: 'Amizade', texto: 'Protegem juntos os cantos do Portão Norte.' }, { com: 'kaiju', tipo: 'Conflito', texto: 'Ele queima, ela replanta. Ciclo sem fim.' }],
    curiosidades: ['Cada pétala dela é uma versão antiga de um arquivo.', 'Tem um canteiro só de logs.', 'Nunca perdeu um backup.']
  },
  {
    id: 'latencia', nome: 'Dr. Latência', titulo: 'O Que Chega Atrasado', classe: 'Estrategista', elemento: 'Tempo', cor: '#FFC857', forma: 'crescente',
    stats: { hp: 100, atk: 65, def: 55, spd: 70, nrg: 110 },
    moves: [
      { id: 'eco-futuro', nome: 'Eco do Futuro', tipo: 'dano', poder: 31, custo: 25, desc: 'Atinge o alvo com um golpe que ele ainda vai levar.' },
      { id: 'pausa', nome: 'Pausa Forçada', tipo: 'atordoa', poder: 18, custo: 40, chance: 0.55, desc: 'Congela o tempo local. 55% de chance de atordoar.' },
      { id: 'recuo', nome: 'Rebobinar', tipo: 'cura', poder: 28, custo: 30, desc: 'Desfaz parte do dano: recupera 28 de vida.' }
    ],
    origem: 'Relógio Partido, torre sem horário', estreia: 'Temporada 1', afiliacao: 'Ordem do Intervalo', altura: '1,90 m', peso: '70 ms',
    lore: [
      'Dr. Latência estuda o tempo que falta entre um clique e a resposta. Concluiu que esse intervalo é um lugar, e passou a morar nele.',
      'Sempre chega atrasado por convicção. Diz que quem chega na hora só viu metade do evento.'
    ],
    frases: {
      entrada: 'Perdão pelo atraso. Quer dizer, pela antecedência.',
      ataque: ['Isso vai doer... em três segundos.', 'Eu já tinha te acertado.', 'Calma. O futuro ainda não chegou.'],
      vitoria: 'Cheguei exatamente quando precisava.',
      derrota: 'Timeout... eu já sabia.',
      idle: ['Estou atrasado, mas de propósito.', 'Já respondi. Você ainda não perguntou.', 'O tempo é só um buffer.']
    },
    relacoes: [{ com: 'nyx', tipo: 'Parceria', texto: 'Guardam juntos o segredo do frame perdido.' }, { com: 'lumi', tipo: 'Discórdia', texto: 'Chega depois de todo refrão dela.' }],
    curiosidades: ['O relógio dele marca a hora que ainda não existe.', 'Nunca foi visto correndo.', 'Responde antes de ouvir a pergunta.']
  }
];


/* ---------- Elenco multiverso ----------
   Personagens de obras de terceiros, citados como fã. Nome, universo e uma frase de apresentação são fatos públicos.
   Atributos e golpes são regras do jogo, criadas aqui; os emblemas são desenhos originais do GeekZS, não retratos.
   Nenhuma fala oficial é reproduzida. Sem afiliação com os detentores dos direitos. */
const UNI = {
  'Bleach': '#41C1FF', 'Fullmetal Alchemist': '#C0392B', 'Hunter x Hunter': '#3CB371', 'One Punch Man': '#F6D743', 'Fairy Tail': '#FF7043', 'Black Clover': '#8E7CC3', 'Tensei Slime': '#4DD0E1', 'Cowboy Bebop': '#9E9E9E', 'Naruto': '#FF8A1F', 'Dragon Ball': '#FFB000', 'One Piece': '#E5383B', 'Demon Slayer': '#2BB673', 'Jujutsu Kaisen': '#7C6CF0', 'Attack on Titan': '#A98467', 'My Hero Academia': '#2ECC71',
  'Marvel': '#E23636', 'DC': '#2F7BFF', 'Star Wars': '#F4D03F', 'Harry Potter': '#C8962B', 'Nintendo': '#E60012', 'Pokémon': '#FFCB05', 'Sega': '#1E90FF', 'God of War': '#D8452F',
  'Halo': '#7FA33A', 'Minecraft': '#5FAD41', 'Street Fighter': '#FF5A1F', 'Mortal Kombat': '#D4AF37', 'Final Fantasy': '#4FC3F7', 'Tomb Raider': '#26A69A', 'The Witcher': '#B0BEC5'
};
const KIT = {
  Atacante: { hp: 100, atk: 80, def: 45, spd: 72, nrg: 100, t: [['dano', 30, 20], ['queima', 22, 30], ['atordoa', 24, 40, .45]] },
  Assassino: { hp: 90, atk: 78, def: 40, spd: 94, nrg: 100, t: [['dano', 30, 20], ['queima', 20, 30], ['atordoa', 24, 40, .5]] },
  Bruto: { hp: 130, atk: 76, def: 62, spd: 38, nrg: 90, t: [['dano', 34, 30], ['dano', 28, 22], ['atordoa', 26, 40, .45]] },
  Tanque: { hp: 140, atk: 55, def: 85, spd: 30, nrg: 100, t: [['escudo', 35, 25], ['dano', 34, 30], ['atordoa', 20, 40, .4]] },
  Controle: { hp: 105, atk: 58, def: 58, spd: 60, nrg: 110, t: [['atordoa', 22, 35, .5], ['queima', 26, 30], ['cura', 30, 28]] },
  Suporte: { hp: 110, atk: 45, def: 60, spd: 58, nrg: 120, t: [['cura', 30, 28], ['escudo', 30, 24], ['dano', 26, 20]] },
  Estrategista: { hp: 100, atk: 65, def: 55, spd: 70, nrg: 110, t: [['dano', 31, 25], ['atordoa', 18, 40, .55], ['cura', 28, 30]] },
  Mago: { hp: 95, atk: 74, def: 50, spd: 64, nrg: 115, t: [['dano', 30, 24], ['queima', 24, 30], ['escudo', 30, 26]] }
};
const TDESC = { dano: 'Golpe direto.', queima: 'Dano na hora e queimadura por 3 turnos.', atordoa: 'Dano e chance de o alvo perder o próximo turno.', escudo: 'Cria um escudo que absorve dano.', cura: 'Recupera vida.' };
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const real = (nome, uni, classe, elem, titulo, bio, golpes) => {
  const k = KIT[classe], j = [...nome].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 9 - 4;
  return {
    id: slug(nome), nome, titulo, classe, elemento: elem, cor: UNI[uni], forma: 'emblema', universo: uni, real: true,
    stats: { hp: k.hp + j * 3, atk: k.atk + j, def: k.def - j, spd: k.spd + (j > 0 ? 2 : -2), nrg: k.nrg },
    moves: golpes.map((g, i) => { const [tipo, poder, custo, chance] = k.t[i]; const m = { id: slug(g), nome: g, tipo, poder: poder + (j > 0 ? 1 : 0), custo, desc: TDESC[tipo] + ' Técnica da obra, adaptada às regras da arena.' }; if (chance) m.chance = chance; return m; }),
    origem: uni, estreia: 'Elenco multiverso', afiliacao: uni, altura: 'não informado', peso: 'não informado',
    lore: [bio, 'Este é um personagem de ' + uni + ', citado aqui como homenagem de fã. Os atributos e os golpes são regras do GeekZS, não da obra original. O emblema é um desenho original do GeekZS.'],
    frases: { entrada: 'Entrando na arena.', ataque: ['Lá vai!', 'Segura essa.', 'Agora é pra valer.'], vitoria: 'Vitória na arena.', derrota: 'Essa rodada ficou com você.', idle: ['Pronto para a próxima.', 'Respirando fundo.', 'Foco.'] },
    relacoes: [], curiosidades: ['Universo: ' + uni + '.', 'Classe na arena: ' + classe + '.']
  };
};
const MULTI = [
  real('Naruto Uzumaki', 'Naruto', 'Atacante', 'Vento', 'O Ninja Hiperativo', 'Naruto Uzumaki é o protagonista de Naruto: um ninja da Vila da Folha que sonha em se tornar Hokage e carrega a Raposa de Nove Caudas dentro de si.', ['Rasengan', 'Modo Sábio', 'Clones das Sombras']),
  real('Sasuke Uchiha', 'Naruto', 'Assassino', 'Raio', 'O Vingador', 'Sasuke Uchiha é um ninja do clã Uchiha em Naruto, rival e amigo do protagonista, famoso pelo Sharingan e por técnicas de raio.', ['Chidori', 'Amaterasu', 'Susanoo']),
  real('Goku', 'Dragon Ball', 'Atacante', 'Ki', 'O Saiyajin da Terra', 'Goku é o protagonista de Dragon Ball: um guerreiro saiyajin criado na Terra, apaixonado por lutas e sempre em busca de ficar mais forte.', ['Kamehameha', 'Instinto Superior', 'Genki Dama']),
  real('Vegeta', 'Dragon Ball', 'Atacante', 'Ki', 'O Príncipe dos Saiyajins', 'Vegeta é o príncipe dos saiyajins em Dragon Ball, orgulhoso, rival de Goku e um dos guerreiros mais fortes da série.', ['Final Flash', 'Big Bang Attack', 'Galick Ho']),
  real('Monkey D. Luffy', 'One Piece', 'Bruto', 'Borracha', 'O Capitão Chapéu de Palha', 'Monkey D. Luffy é o protagonista de One Piece: capitão dos Piratas do Chapéu de Palha, com o corpo de borracha graças a uma Akuma no Mi.', ['Gomu Gomu no Pistol', 'Gear Cinco', 'Gomu Gomu no Bazooka']),
  real('Roronoa Zoro', 'One Piece', 'Assassino', 'Aço', 'O Espadachim de Três Espadas', 'Roronoa Zoro é o espadachim da tripulação do Chapéu de Palha em One Piece e luta com o estilo de três espadas.', ['Oni Giri', 'Tora Gari', 'Santoryu Ogi']),
  real('Tanjiro Kamado', 'Demon Slayer', 'Atacante', 'Água', 'O Caçador de Oni', 'Tanjiro Kamado é o protagonista de Demon Slayer: um jovem que vira caçador de demônios para curar a irmã Nezuko.', ['Respiração da Água', 'Hinokami Kagura', 'Nariz Aguçado']),
  real('Satoru Gojo', 'Jujutsu Kaisen', 'Controle', 'Vazio', 'O Mais Forte', 'Satoru Gojo é um feiticeiro de Jujutsu Kaisen, professor e considerado o mais poderoso, dono dos Seis Olhos e da técnica do Infinito.', ['Azul', 'Vermelho', 'Vazio Roxo']),
  real('Levi Ackerman', 'Attack on Titan', 'Assassino', 'Aço', 'O Soldado Mais Forte', 'Levi Ackerman é um capitão da Legião de Reconhecimento em Attack on Titan, conhecido pela agilidade com o equipamento de manobra tridimensional.', ['Giro Mortal', 'Corte da Nuca', 'Manobra Tridimensional']),
  real('Izuku Midoriya', 'My Hero Academia', 'Atacante', 'Força', 'O Herói em Formação', 'Izuku Midoriya é o protagonista de My Hero Academia: um garoto sem poderes que recebe o One For All e treina para ser herói.', ['Detroit Smash', 'Full Cowling', 'Delaware Smash']),
  real('Kakashi Hatake', 'Naruto', 'Estrategista', 'Raio', 'O Ninja Copiador', 'Kakashi Hatake é um ninja da Vila da Folha em Naruto, professor do Time 7, conhecido por copiar técnicas com o olho esquerdo.', ['Chidori', 'Clone de Terra', 'Kamui']),
  real('Itachi Uchiha', 'Naruto', 'Controle', 'Sombra', 'O Prodígio do Clã', 'Itachi Uchiha é um ninja do clã Uchiha em Naruto, mestre de genjutsu e irmão mais velho de Sasuke.', ['Tsukuyomi', 'Katon Bola de Fogo', 'Corvos Ilusórios']),
  real('Ichigo Kurosaki', 'Bleach', 'Atacante', 'Espírito', 'O Shinigami Substituto', 'Ichigo Kurosaki é o protagonista de Bleach: um estudante que ganha poderes de shinigami e protege os vivos dos hollows.', ['Getsuga Tenshou', 'Shunpo', 'Bankai']),
  real('Eren Yeager', 'Attack on Titan', 'Bruto', 'Titã', 'O Titã de Ataque', 'Eren Yeager é o protagonista de Attack on Titan, que jura destruir os titãs após a queda da muralha de sua cidade.', ['Soco de Titã', 'Endurecimento', 'Grito Titânico']),
  real('Mikasa Ackerman', 'Attack on Titan', 'Assassino', 'Aço', 'A Lâmina Leal', 'Mikasa Ackerman é uma soldada de elite de Attack on Titan, habilidosa com o equipamento de manobra tridimensional.', ['Corte em Espiral', 'Manobra Tridimensional', 'Golpe Duplo']),
  real('Nezuko Kamado', 'Demon Slayer', 'Bruto', 'Sangue', 'A Irmã Demônio', 'Nezuko Kamado é a irmã de Tanjiro em Demon Slayer, transformada em demônio mas ainda protetora da família.', ['Chute Flamejante', 'Sangue Explosivo', 'Forma Gigante']),
  real('Zenitsu Agatsuma', 'Demon Slayer', 'Assassino', 'Raio', 'O Trovão Veloz', 'Zenitsu Agatsuma é um caçador de demônios medroso mas veloz em Demon Slayer, usuário da Respiração do Trovão.', ['Relâmpago Divino', 'Seis Rajadas', 'Passo do Trovão']),
  real('Yuji Itadori', 'Jujutsu Kaisen', 'Atacante', 'Força', 'O Recipiente', 'Yuji Itadori é o protagonista de Jujutsu Kaisen, um estudante de força física enorme que abriga uma maldição poderosa.', ['Soco Divergente', 'Black Flash', 'Pancada Dupla']),
  real('Megumi Fushiguro', 'Jujutsu Kaisen', 'Controle', 'Sombra', 'O Feiticeiro das Sombras', 'Megumi Fushiguro é um feiticeiro de Jujutsu Kaisen que invoca criaturas a partir de sua própria sombra.', ['Cão Divino', 'Cão Divino Total', 'Expansão Jardim das Sombras']),
  real('Katsuki Bakugo', 'My Hero Academia', 'Atacante', 'Explosão', 'O Herói Explosivo', 'Katsuki Bakugo é um aluno da U.A. em My Hero Academia, com uma individualidade que cria explosões pelas mãos.', ['Explosão Rápida', 'Impacto de Howitzer', 'Estouro Cego']),
  real('All Might', 'My Hero Academia', 'Tanque', 'Força', 'O Símbolo da Paz', 'All Might é o herói número um de My Hero Academia, famoso pela força imensa e pelo sorriso confiante.', ['Soco de Detroit', 'Texas Smash', 'Aperto Heroico']),
  real('Edward Elric', 'Fullmetal Alchemist', 'Mago', 'Alquimia', 'O Alquimista de Aço', 'Edward Elric é o protagonista de Fullmetal Alchemist: um jovem alquimista que busca recuperar o corpo do irmão.', ['Lança de Pedra', 'Braço de Lâmina', 'Transmutação Rápida']),
  real('Killua Zoldyck', 'Hunter x Hunter', 'Assassino', 'Raio', 'O Assassino Prodígio', 'Killua Zoldyck é um jovem caçador de Hunter x Hunter, treinado desde criança como assassino e amigo de Gon.', ['Godspeed', 'Garras Elétricas', 'Yo-Yo Relâmpago']),
  real('Gon Freecss', 'Hunter x Hunter', 'Atacante', 'Aura', 'O Caçador Inocente', 'Gon Freecss é o protagonista de Hunter x Hunter, um garoto que se torna caçador para encontrar o pai.', ['Jajanken Pedra', 'Jajanken Papel', 'Vara de Pescar']),
  real('Saitama', 'One Punch Man', 'Bruto', 'Força', 'O Herói de Um Soco', 'Saitama é o protagonista de One Punch Man, um herói que derrota qualquer inimigo com um único soco.', ['Soco Normal', 'Série de Socos', 'Soco Sério']),
  real('Natsu Dragneel', 'Fairy Tail', 'Atacante', 'Fogo', 'O Mago Dragão de Fogo', 'Natsu Dragneel é o protagonista de Fairy Tail, um mago da guilda que usa magia de dragão de fogo.', ['Rugido do Dragão de Fogo', 'Punho de Fogo', 'Espada de Chamas']),
  real('Erza Scarlet', 'Fairy Tail', 'Estrategista', 'Aço', 'A Rainha das Fadas', 'Erza Scarlet é uma maga de Fairy Tail que troca de armaduras para ganhar poderes diferentes.', ['Armadura do Imperador', 'Chuva de Espadas', 'Armadura Adamantina']),
  real('Asta', 'Black Clover', 'Bruto', 'Antimagia', 'O Cavaleiro sem Magia', 'Asta é o protagonista de Black Clover, um jovem sem magia que luta com espadas antimagia.', ['Corte Antimagia', 'Demônio Cortador', 'Modo Demônio']),
  real('Rimuru Tempest', 'Tensei Slime', 'Controle', 'Devorar', 'O Slime Soberano', 'Rimuru Tempest é o protagonista de Tensei Shitara Slime Datta Ken, que renasce como um slime e funda uma nação de monstros.', ['Predador', 'Raio Destruidor', 'Barreira Absoluta']),
  real('Spike Spiegel', 'Cowboy Bebop', 'Estrategista', 'Tiro', 'O Caçador de Recompensas', 'Spike Spiegel é o protagonista de Cowboy Bebop, caçador de recompensas elegante que luta com jeet kune do e pistola.', ['Jeet Kune Do', 'Tiro Preciso', 'Fuga Elegante']),
];
LEGACY.forEach((c) => { if (!c.universo) c.universo = 'GeekZS'; });
/* personagens de outras mídias, guardados fora do elenco ativo */
const EXTRA = [
  real('Homem-Aranha', 'Marvel', 'Assassino', 'Teia', 'O Amigão da Vizinhança', 'O Homem-Aranha é Peter Parker, um jovem de Nova York que ganhou poderes de aranha e usa a agilidade e as teias para proteger a cidade.', ['Teia Rápida', 'Sentido Aranha', 'Chute Acrobático']),
  real('Homem de Ferro', 'Marvel', 'Mago', 'Tecnologia', 'O Gênio de Armadura', 'O Homem de Ferro é Tony Stark, engenheiro bilionário da Marvel que se protege e luta com uma armadura de tecnologia própria.', ['Raio Repulsor', 'Míssil Inteligente', 'Escudo da Armadura']),
  real('Thor', 'Marvel', 'Bruto', 'Trovão', 'O Deus do Trovão', 'Thor é o deus nórdico do trovão na Marvel, filho de Odin, que luta com um martelo encantado e controla raios.', ['Golpe de Mjolnir', 'Tempestade', 'Chamado do Trovão']),
  real('Hulk', 'Marvel', 'Tanque', 'Raiva', 'O Gigante Verde', 'Hulk é a forma que o cientista Bruce Banner assume quando fica furioso: muito forte e muito resistente.', ['Pele Dura', 'Esmagar', 'Palmas do Trovão']),
  real('Capitão América', 'Marvel', 'Tanque', 'Escudo', 'O Primeiro Vingador', 'O Capitão América é Steve Rogers, soldado da Marvel que ganhou força de super-soldado e luta com um escudo de vibranium.', ['Escudo Defensivo', 'Arremesso de Escudo', 'Investida Heroica']),
  real('Batman', 'DC', 'Estrategista', 'Sombra', 'O Cavaleiro das Trevas', 'Batman é Bruce Wayne, o herói de Gotham City da DC que não tem superpoderes e depende de inteligência, treino e equipamento.', ['Batarangue', 'Plano de Contingência', 'Fumaça de Fuga']),
  real('Superman', 'DC', 'Bruto', 'Sol', 'O Homem de Aço', 'O Superman é Clark Kent, um kryptoniano criado na Terra, com superforça, voo e visão de calor.', ['Soco Supersônico', 'Visão de Calor', 'Sopro Gelado']),
  real('Mulher-Maravilha', 'DC', 'Atacante', 'Mito', 'A Princesa Amazona', 'A Mulher-Maravilha é Diana de Temiscira, guerreira amazona da DC, com força, espada, escudo e o Laço da Verdade.', ['Laço da Verdade', 'Espada de Temiscira', 'Escudo Amazona']),
  real('Darth Vader', 'Star Wars', 'Bruto', 'Sombra', 'O Lorde Sith', 'Darth Vader é um lorde Sith de Star Wars, antes conhecido como Anakin Skywalker, que serve ao Império com sabre de luz e a Força.', ['Sabre de Luz Vermelho', 'Sufocar pela Força', 'Armadura Negra']),
  real('Yoda', 'Star Wars', 'Controle', 'Força', 'O Mestre Jedi', 'Yoda é um mestre Jedi de Star Wars, pequeno, muito antigo e muito poderoso na Força.', ['Empurrão da Força', 'Relâmpago de Sabre', 'Meditação Jedi']),
  real('Harry Potter', 'Harry Potter', 'Mago', 'Magia', 'O Menino que Sobreviveu', 'Harry Potter é o protagonista da série de J. K. Rowling: um bruxo que estuda em Hogwarts e enfrenta Lord Voldemort.', ['Expelliarmus', 'Patrono', 'Estupefaça']),
  real('Hermione Granger', 'Harry Potter', 'Controle', 'Magia', 'A Mais Inteligente da Turma', 'Hermione Granger é uma bruxa de Hogwarts na série Harry Potter, aluna brilhante e amiga do protagonista.', ['Petrificus Totalus', 'Fogo Azul', 'Feitiço Reparo']),
  real('Mario', 'Nintendo', 'Atacante', 'Fogo', 'O Encanador do Reino Cogumelo', 'Mario é o mascote da Nintendo: um encanador que salva a Princesa Peach do Bowser em jogos de plataforma.', ['Pisão', 'Bola de Fogo', 'Super Estrela']),
  real('Link', 'Nintendo', 'Atacante', 'Luz', 'O Herói de Hyrule', 'Link é o herói da série The Legend of Zelda: um espadachim que luta pela princesa Zelda e pelo reino de Hyrule.', ['Espada Mestra', 'Escudo Hyliano', 'Bumerangue']),
  real('Pikachu', 'Pokémon', 'Atacante', 'Elétrico', 'O Pokémon Rato Elétrico', 'Pikachu é um Pokémon do tipo elétrico e o mascote da franquia Pokémon, parceiro de Ash na série animada.', ['Choque do Trovão', 'Cauda de Ferro', 'Ataque Rápido']),
  real('Sonic', 'Sega', 'Assassino', 'Vento', 'O Ouriço Mais Rápido', 'Sonic é o mascote da Sega: um ouriço azul supersônico que enfrenta o Dr. Eggman.', ['Spin Dash', 'Ataque Teleguiado', 'Super Sonic']),
  real('Kratos', 'God of War', 'Bruto', 'Fúria', 'O Fantasma de Esparta', 'Kratos é o protagonista de God of War: um guerreiro espartano que enfrenta deuses gregos e depois nórdicos.', ['Lâminas do Caos', 'Machado Leviatã', 'Fúria de Esparta']),
  real('Master Chief', 'Halo', 'Tanque', 'Energia', 'O Supersoldado', 'Master Chief é o protagonista de Halo: um supersoldado da humanidade em uma armadura Mjolnir.', ['Escudo de Energia', 'Rifle de Assalto', 'Granada de Plasma']),
  real('Steve', 'Minecraft', 'Suporte', 'Bloco', 'O Construtor', 'Steve é um dos personagens jogáveis de Minecraft, que explora, constrói e sobrevive em um mundo feito de blocos.', ['Poção de Cura', 'Parede de Blocos', 'Picareta de Diamante']),
  real('Ryu', 'Street Fighter', 'Atacante', 'Ki', 'O Lutador Errante', 'Ryu é o lutador clássico de Street Fighter, que viaja atrás de combates e domina o Hadouken.', ['Hadouken', 'Tatsumaki Senpukyaku', 'Shoryuken']),
  real('Scorpion', 'Mortal Kombat', 'Assassino', 'Inferno', 'O Espectro Ninja', 'Scorpion é um ninja espectral de Mortal Kombat, ligado ao fogo e a uma corrente com arpão.', ['Arpão', 'Sopro Infernal', 'Teleporte em Chamas']),
  real('Cloud Strife', 'Final Fantasy', 'Atacante', 'Aço', 'O Ex-SOLDADO', 'Cloud Strife é o protagonista de Final Fantasy VII: um mercenário com uma enorme espada que se junta à resistência contra a Shinra.', ['Golpe Cruzado', 'Limite Final', 'Postura Defensiva']),
  real('Lara Croft', 'Tomb Raider', 'Assassino', 'Aventura', 'A Caçadora de Tumbas', 'Lara Croft é a aventureira de Tomb Raider, arqueóloga que explora ruínas e enfrenta perigos com pistolas e arco.', ['Tiro Duplo', 'Flecha Incendiária', 'Gancho de Escalada']),
  real('Geralt de Rívia', 'The Witcher', 'Atacante', 'Sinal', 'O Lobo Branco', 'Geralt de Rívia é o bruxo caçador de monstros da série The Witcher, treinado para lutar com espadas e sinais mágicos.', ['Sinal Igni', 'Sinal Aard', 'Sinal Quen'])
];
const VOICES = require('./voices');
const CHARACTERS = MULTI.map((c) => { const v = VOICES[c.id]; return v ? { ...c, frases: { ...c.frases, entrada: v.e, ataque: v.a, vitoria: v.w, derrota: v.d, taunt: v.t } } : c; });

module.exports = { CHARACTERS, GOLPE, LEGACY, EXTRA };
