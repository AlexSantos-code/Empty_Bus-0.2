// Dados de exemplo (mock). Quando houver API real, troque por um fetch().
// seated / standing = pessoas sentadas e em pé a bordo agora (mock, capacidade total de 70); stop = id da parada no mapa; via = pontos do itinerário (entre início e Centro)
export const BUSES = [
  { line: '201', name: 'Terminal Central', direction: 'Centro', minutes: 3,  stop: 'terminal-central',  seated: 38, standing: 20, via: ['Av. Brasil', 'Praça da Liberdade', 'Hospital Municipal'] },
  { line: '307', name: 'Joana Bezerra',    direction: 'Centro', minutes: 7,  stop: 'ti-joana-bezerra', seated: 7, standing: 2, via: ['Rua das Acácias', 'Escola Estadual', 'Mercado Público'] },
  { line: '412', name: 'Boa Vista',        direction: 'Centro', minutes: 12, stop: 'boa-vista',        seated: 22, standing: 5, via: ['Rua da Aurora', 'Ponte Princesa Isabel', 'Praça da República'] },
  { line: '518', name: 'Derby',            direction: 'Centro', minutes: 18, stop: 'derby',            seated: 26, standing: 5, via: ['Av. Conde da Boa Vista', 'Praça Maciel Pinheiro', 'Mercado de São José'], color: '#8e44ad' },
  { line: '623', name: 'Boa Viagem',       direction: 'Centro', minutes: 25, stop: 'boa-viagem',       seated: 10, standing: 2, via: ['Av. Domingos Ferreira', 'Pina', 'Ponte Paulo Guerra'], color: '#16a085' },
];
