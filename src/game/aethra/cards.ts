export type Timbre = 'Térmico' | 'Cinético' | 'Elétrico' | 'Vibracional' | 'Luminoso' | 'Neutro'
export type Card = {
  id: string
  name: string
  kind: 'hero' | 'unit' | 'spell' | 'weapon' | 'scenario'
  timbre: Timbre
  cost: number
  text: string
  convergence?: string
  attack?: number
  health?: number
  durability?: number
  affinity?: Timbre
}

// Catálogo piloto de Aethra.
export const CARDS: Record<string, Card> = {
  "H01": {
    "id": "H01",
    "name": "Condutor da Brasa",
    "kind": "hero",
    "timbre": "Térmico",
    "cost": 0,
    "text": "Fica fora do deck; define o Timbre principal. Sem habilidade ativa.",
    "health": 18
  },
  "H02": {
    "id": "H02",
    "name": "Vetor de Marcha",
    "kind": "hero",
    "timbre": "Cinético",
    "cost": 0,
    "text": "Fica fora do deck; define o Timbre principal. Sem habilidade ativa.",
    "health": 18
  },
  "H03": {
    "id": "H03",
    "name": "Vigia do Pulso",
    "kind": "hero",
    "timbre": "Elétrico",
    "cost": 0,
    "text": "Fica fora do deck; define o Timbre principal. Sem habilidade ativa.",
    "health": 18
  },
  "H04": {
    "id": "H04",
    "name": "Escuta do Eco",
    "kind": "hero",
    "timbre": "Vibracional",
    "cost": 0,
    "text": "Fica fora do deck; define o Timbre principal. Sem habilidade ativa.",
    "health": 18
  },
  "H05": {
    "id": "H05",
    "name": "Farol da Vigília",
    "kind": "hero",
    "timbre": "Luminoso",
    "cost": 0,
    "text": "Fica fora do deck; define o Timbre principal. Sem habilidade ativa.",
    "health": 18
  },
  "L01": {
    "id": "L01",
    "name": "Guardião da Brasa",
    "kind": "unit",
    "timbre": "Térmico",
    "cost": 3,
    "text": "Ao entrar, cause 1 de dano a um lacaio inimigo escolhido.",
    "attack": 2,
    "health": 2
  },
  "L02": {
    "id": "L02",
    "name": "Batedor de Passo",
    "kind": "unit",
    "timbre": "Cinético",
    "cost": 2,
    "text": "Ao entrar, dê +1 de ataque a outro lacaio aliado até o fim do turno.",
    "attack": 2,
    "health": 3
  },
  "L03": {
    "id": "L03",
    "name": "Leitor de Faíscas",
    "kind": "unit",
    "timbre": "Elétrico",
    "cost": 3,
    "text": "Ao entrar, compre 1 carta.",
    "attack": 2,
    "health": 4
  },
  "L04": {
    "id": "L04",
    "name": "Distorcedor de Ecos",
    "kind": "unit",
    "timbre": "Vibracional",
    "cost": 3,
    "text": "Ao entrar, um lacaio inimigo escolhido perde 1 de ataque até o início do próximo turno do controlador deste efeito, mínimo 0.",
    "attack": 2,
    "health": 5
  },
  "L05": {
    "id": "L05",
    "name": "Sentinela do Clarão",
    "kind": "unit",
    "timbre": "Luminoso",
    "cost": 3,
    "text": "Ao entrar, restaure 2 de vida ao herói ou a um lacaio aliado escolhido, sem exceder a vida máxima.",
    "attack": 2,
    "health": 3
  },
  "L06": {
    "id": "L06",
    "name": "Batedor de Trilha",
    "kind": "unit",
    "timbre": "Neutro",
    "cost": 1,
    "text": "Não desperto. Sem efeito adicional.",
    "attack": 1,
    "health": 2
  },
  "L07": {
    "id": "L07",
    "name": "Explorador de Margem",
    "kind": "unit",
    "timbre": "Neutro",
    "cost": 2,
    "text": "Não desperto. Sem efeito adicional.",
    "attack": 2,
    "health": 2
  },
  "L08": {
    "id": "L08",
    "name": "Guia de Caravana",
    "kind": "unit",
    "timbre": "Neutro",
    "cost": 3,
    "text": "Não desperto. Sem efeito adicional.",
    "attack": 2,
    "health": 4
  },
  "L09": {
    "id": "L09",
    "name": "Patrulheiro de Rocha",
    "kind": "unit",
    "timbre": "Neutro",
    "cost": 3,
    "text": "Não desperto. Sem efeito adicional.",
    "attack": 3,
    "health": 3
  },
  "L10": {
    "id": "L10",
    "name": "Vigia de Passagem",
    "kind": "unit",
    "timbre": "Neutro",
    "cost": 4,
    "text": "Não desperto. Sem efeito adicional.",
    "attack": 3,
    "health": 5
  },
  "L11": {
    "id": "L11",
    "name": "Faísca Errante",
    "kind": "unit",
    "timbre": "Térmico",
    "cost": 1,
    "text": "Ao morrer, acrescente 1 ao seu contador de Desgaste. Isso pode derrotar seu Herói.",
    "attack": 2,
    "health": 1
  },
  "L12": {
    "id": "L12",
    "name": "Corredor de Vetores",
    "kind": "unit",
    "timbre": "Cinético",
    "cost": 1,
    "text": "Ao entrar, dê +1 de ataque ao Lacaio imediatamente à esquerda até o fim do turno.",
    "attack": 1,
    "health": 2
  },
  "L13": {
    "id": "L13",
    "name": "Condutor Menor",
    "kind": "unit",
    "timbre": "Elétrico",
    "cost": 1,
    "text": "Ao entrar, ganhe 1 Ekhon na Reserva, até o limite de 2.",
    "attack": 1,
    "health": 1
  },
  "L14": {
    "id": "L14",
    "name": "Sussurro Instável",
    "kind": "unit",
    "timbre": "Vibracional",
    "cost": 1,
    "text": "Ao entrar, o Lacaio na posição oposta perde 1 de ataque até o início do seu próximo turno.",
    "attack": 1,
    "health": 1
  },
  "L15": {
    "id": "L15",
    "name": "Sentinela da Aurora",
    "kind": "unit",
    "timbre": "Luminoso",
    "cost": 1,
    "text": "Ao morrer, restaure 1 PV do seu Herói.",
    "attack": 1,
    "health": 2
  },
  "F01": {
    "id": "F01",
    "name": "Fenda de Calor",
    "kind": "spell",
    "timbre": "Térmico",
    "cost": 2,
    "text": "Cause 3 de dano ao lacaio escolhido.",
    "convergence": "Cause 1 de dano ao herói inimigo."
  },
  "F02": {
    "id": "F02",
    "name": "Impulso Dirigido",
    "kind": "spell",
    "timbre": "Cinético",
    "cost": 1,
    "text": "Dê +2 de ataque ao lacaio escolhido até o fim do turno.",
    "convergence": "Dê mais +1 de ataque ao mesmo lacaio até o fim do turno."
  },
  "F03": {
    "id": "F03",
    "name": "Leitura de Pulso",
    "kind": "spell",
    "timbre": "Elétrico",
    "cost": 1,
    "text": "Compre 1 carta.",
    "convergence": "Compre mais 1 carta."
  },
  "F04": {
    "id": "F04",
    "name": "Onda de Desvio",
    "kind": "spell",
    "timbre": "Vibracional",
    "cost": 2,
    "text": "O lacaio escolhido perde 2 de ataque até o início do próximo turno do controlador deste efeito, mínimo 0.",
    "convergence": "Ele perde mais 1 de ataque no mesmo período, mínimo 0."
  },
  "F05": {
    "id": "F05",
    "name": "Refração de Luz",
    "kind": "spell",
    "timbre": "Luminoso",
    "cost": 3,
    "text": "Restaure 3 de vida ao alvo escolhido, sem exceder a vida máxima.",
    "convergence": "Restaure mais 1 de vida ao mesmo alvo, sem exceder a vida máxima."
  },
  "A01": {
    "id": "A01",
    "name": "Lâmina de Trilha",
    "kind": "weapon",
    "timbre": "Neutro",
    "cost": 2,
    "text": "Equipe no herói, substituindo a arma anterior. O herói pode atacar uma vez por turno. Cada ataque gasta 1 de durabilidade. Lacaio defensor retalia simultaneamente.",
    "attack": 1,
    "durability": 3
  },
  "A02": {
    "id": "A02",
    "name": "Machado de Margem",
    "kind": "weapon",
    "timbre": "Neutro",
    "cost": 3,
    "text": "Equipe no herói, substituindo a arma anterior. O herói pode atacar uma vez por turno. Cada ataque gasta 1 de durabilidade. Lacaio defensor retalia simultaneamente.",
    "attack": 2,
    "durability": 2
  },
  "A03": {
    "id": "A03",
    "name": "Martelo de Passagem",
    "kind": "weapon",
    "timbre": "Neutro",
    "cost": 4,
    "text": "Equipe no herói, substituindo a arma anterior. O herói pode atacar uma vez por turno. Cada ataque gasta 1 de durabilidade. Lacaio defensor retalia simultaneamente.",
    "attack": 3,
    "durability": 1
  },
  "A04": {
    "id": "A04",
    "name": "Lança de Vigília",
    "kind": "weapon",
    "timbre": "Neutro",
    "cost": 4,
    "text": "Equipe no herói, substituindo a arma anterior. O herói pode atacar uma vez por turno. Cada ataque gasta 1 de durabilidade. Lacaio defensor retalia simultaneamente.",
    "attack": 2,
    "durability": 3
  },
  "A05": {
    "id": "A05",
    "name": "Sabre de Caravana",
    "kind": "weapon",
    "timbre": "Neutro",
    "cost": 3,
    "text": "Equipe no herói, substituindo a arma anterior. O herói pode atacar uma vez por turno. Cada ataque gasta 1 de durabilidade. Lacaio defensor retalia simultaneamente.",
    "attack": 1,
    "durability": 4
  },
  "C01": {
    "id": "C01",
    "name": "Vale de Cinzas",
    "kind": "scenario",
    "timbre": "Neutro",
    "cost": 1,
    "text": "A cada turno, o primeiro Lacaio ou Feitiço Térmico de custo 2 ou mais custa 1 a menos. Cada desconto reduz em 1 o Desgaste do dono do Cenário. Expira no início do segundo turno seguinte do dono.",
    "affinity": "Térmico"
  },
  "C02": {
    "id": "C02",
    "name": "Passagem de Correntes",
    "kind": "scenario",
    "timbre": "Neutro",
    "cost": 1,
    "text": "A cada turno, o primeiro Lacaio ou Feitiço Cinético de custo 2 ou mais custa 1 a menos. Cada desconto reduz em 1 o Desgaste do dono do Cenário. Expira no início do segundo turno seguinte do dono.",
    "affinity": "Cinético"
  },
  "C03": {
    "id": "C03",
    "name": "Campo de Descargas",
    "kind": "scenario",
    "timbre": "Neutro",
    "cost": 1,
    "text": "A cada turno, o primeiro Lacaio ou Feitiço Elétrico de custo 2 ou mais custa 1 a menos. Cada desconto reduz em 1 o Desgaste do dono do Cenário. Expira no início do segundo turno seguinte do dono.",
    "affinity": "Elétrico"
  },
  "C04": {
    "id": "C04",
    "name": "Câmara de Ecos",
    "kind": "scenario",
    "timbre": "Neutro",
    "cost": 1,
    "text": "A cada turno, o primeiro Lacaio ou Feitiço Vibracional de custo 2 ou mais custa 1 a menos. Cada desconto reduz em 1 o Desgaste do dono do Cenário. Expira no início do segundo turno seguinte do dono.",
    "affinity": "Vibracional"
  },
  "C05": {
    "id": "C05",
    "name": "Terraço de Claridade",
    "kind": "scenario",
    "timbre": "Neutro",
    "cost": 1,
    "text": "A cada turno, o primeiro Lacaio ou Feitiço Luminoso de custo 2 ou mais custa 1 a menos. Cada desconto reduz em 1 o Desgaste do dono do Cenário. Expira no início do segundo turno seguinte do dono.",
    "affinity": "Luminoso"
  }
}

export const HEROES = Object.values(CARDS).filter(card => card.kind === 'hero')
export function getCard(id: string): Card {
  const card = Object.hasOwn(CARDS, id) ? CARDS[id] : undefined
  if (!card) throw new Error(`Carta desconhecida: ${id}`)
  return card
}
export function cardText(card: Card): string {
  return card.convergence ? `${card.text} Convergência: ${card.convergence}` : card.text
}
