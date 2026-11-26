import brasilImg from '../assets/images/dest_brasil_litoral_1794794723677.jpg';
import europaImg from '../assets/images/dest_europa_cores_1794794723671.jpg';
import asiaImg from '../assets/images/dest_asia_templos_1794794724443.jpg';
import americasImg from '../assets/images/dest_americas_cidades_1794794724374.jpg';
import africaOceaniaImg from '../assets/images/dest_africa_oceania_1794794724982.jpg';

export type BrazilRegion = 'Norte' | 'Nordeste' | 'Centro-Oeste' | 'Sudeste' | 'Sul';

export interface CityOption {
  name: string;
  lat: number;
  lng: number;
}

export interface BrazilStateInfo {
  code: string;
  name: string;
  region: BrazilRegion;
  capital: string;
  lat: number;
  lng: number;
  cities: CityOption[];
  highlight: string;
}

export interface ContinentInfo {
  id: string;
  name: string;
  tagline: string;
  accentHex: string;
  cardBg: string;
  image: string;
}

export interface CountryInfo {
  code: string;
  name: string;
  continent: string;
  flag: string;
  accentHex: string;
  image: string;
  lat: number;
  lng: number;
  cities: CityOption[];
}

export const DESTINATION_IMAGES = {
  brasil: brasilImg,
  europa: europaImg,
  asia: asiaImg,
  americas: americasImg,
  africaOceania: africaOceaniaImg,
};

export const BRAZIL_REGION_COLORS: Record<
  BrazilRegion,
  { fill: string; hover: string; active: string; text: string; bg: string; border: string }
> = {
  Norte: {
    fill: '#6ee7b7',
    hover: '#34d399',
    active: '#059669',
    text: 'text-emerald-800',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
  },
  Nordeste: {
    fill: '#fda4af',
    hover: '#fb7185',
    active: '#e11d48',
    text: 'text-rose-800',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
  },
  'Centro-Oeste': {
    fill: '#fcd34d',
    hover: '#fbbf24',
    active: '#d97706',
    text: 'text-amber-800',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
  },
  Sudeste: {
    fill: '#7dd3fc',
    hover: '#38bdf8',
    active: '#0284c7',
    text: 'text-sky-800',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
  },
  Sul: {
    fill: '#a5b4fc',
    hover: '#818cf8',
    active: '#4f46e5',
    text: 'text-indigo-800',
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
  },
};

export const BRAZIL_STATES: BrazilStateInfo[] = [
  {
    code: 'AC',
    name: 'Acre',
    region: 'Norte',
    capital: 'Rio Branco',
    lat: -9.9749,
    lng: -67.8243,
    highlight: 'Floresta Amazônica, seringais históricos e cultura amazônica',
    cities: [
      { name: 'Rio Branco', lat: -9.9749, lng: -67.8243 },
      { name: 'Cruzeiro do Sul', lat: -7.6276, lng: -72.6756 },
    ],
  },
  {
    code: 'AL',
    name: 'Alagoas',
    region: 'Nordeste',
    capital: 'Maceió',
    lat: -9.6658,
    lng: -35.735,
    highlight: 'Piscinas naturais cristalinas de Maragogi e falésias coloridas',
    cities: [
      { name: 'Maceió', lat: -9.6658, lng: -35.735 },
      { name: 'Maragogi', lat: -9.0122, lng: -35.2225 },
      { name: 'São Miguel dos Milagres', lat: -9.2661, lng: -35.3736 },
    ],
  },
  {
    code: 'AP',
    name: 'Amapá',
    region: 'Norte',
    capital: 'Macapá',
    lat: 0.0349,
    lng: -51.0694,
    highlight: 'Marco Zero do Equador e Fortaleza de São José às margens do Amazonas',
    cities: [
      { name: 'Macapá', lat: 0.0349, lng: -51.0694 },
      { name: 'Santana', lat: -0.0583, lng: -51.1817 },
    ],
  },
  {
    code: 'AM',
    name: 'Amazonas',
    region: 'Norte',
    capital: 'Manaus',
    lat: -3.119,
    lng: -60.0217,
    highlight: 'Teatro Amazonas, Encontro das Águas e selva preservada',
    cities: [
      { name: 'Manaus', lat: -3.119, lng: -60.0217 },
      { name: 'Parintins', lat: -2.6283, lng: -56.7358 },
      { name: 'Presidente Figueiredo', lat: -2.0289, lng: -60.0233 },
    ],
  },
  {
    code: 'BA',
    name: 'Bahia',
    region: 'Nordeste',
    capital: 'Salvador',
    lat: -12.9714,
    lng: -38.5014,
    highlight: 'Pelourinho, Chapada Diamantina, Trancoso e gastronomia baiana',
    cities: [
      { name: 'Salvador', lat: -12.9714, lng: -38.5014 },
      { name: 'Porto Seguro', lat: -16.4497, lng: -39.0647 },
      { name: 'Lençóis', lat: -12.5625, lng: -41.3917 },
      { name: 'Morro de São Paulo', lat: -13.3775, lng: -38.9161 },
      { name: 'Itacaré', lat: -14.2775, lng: -38.9969 },
    ],
  },
  {
    code: 'CE',
    name: 'Ceará',
    region: 'Nordeste',
    capital: 'Fortaleza',
    lat: -3.7319,
    lng: -38.5267,
    highlight: 'Dunas de Jericoacoara, Canoa Quebrada e praias de vento constante',
    cities: [
      { name: 'Fortaleza', lat: -3.7319, lng: -38.5267 },
      { name: 'Jericoacoara', lat: -2.7928, lng: -40.5141 },
      { name: 'Canoa Quebrada', lat: -4.525, lng: -37.7056 },
    ],
  },
  {
    code: 'DF',
    name: 'Distrito Federal',
    region: 'Centro-Oeste',
    capital: 'Brasília',
    lat: -15.7975,
    lng: -47.8919,
    highlight: 'Arquitetura modernista de Niemeyer, Eixo Monumental e Lago Paranoá',
    cities: [{ name: 'Brasília', lat: -15.7975, lng: -47.8919 }],
  },
  {
    code: 'ES',
    name: 'Espírito Santo',
    region: 'Sudeste',
    capital: 'Vitória',
    lat: -20.3155,
    lng: -40.3128,
    highlight: 'Convento da Penha, Pedra Azul e moqueca capixaba',
    cities: [
      { name: 'Vitória', lat: -20.3155, lng: -40.3128 },
      { name: 'Vila Velha', lat: -20.3297, lng: -40.2925 },
      { name: 'Domingos Martins', lat: -20.3622, lng: -40.6594 },
    ],
  },
  {
    code: 'GO',
    name: 'Goiás',
    region: 'Centro-Oeste',
    capital: 'Goiânia',
    lat: -16.6869,
    lng: -49.2648,
    highlight: 'Chapada dos Veadeiros, Pirenópolis e águas termais',
    cities: [
      { name: 'Goiânia', lat: -16.6869, lng: -49.2648 },
      { name: 'Alto Paraíso de Goiás', lat: -14.1325, lng: -47.5106 },
      { name: 'Pirenópolis', lat: -15.8522, lng: -48.9589 },
      { name: 'Caldas Novas', lat: -17.7444, lng: -48.6258 },
    ],
  },
  {
    code: 'MA',
    name: 'Maranhão',
    region: 'Nordeste',
    capital: 'São Luís',
    lat: -2.5307,
    lng: -44.3068,
    highlight: 'Lençóis Maranhenses, azulejos coloniais e Chapada das Mesas',
    cities: [
      { name: 'São Luís', lat: -2.5307, lng: -44.3068 },
      { name: 'Barreirinhas', lat: -2.7469, lng: -42.8264 },
      { name: 'Atins', lat: -2.5706, lng: -42.7478 },
    ],
  },
  {
    code: 'MT',
    name: 'Mato Grosso',
    region: 'Centro-Oeste',
    capital: 'Cuiabá',
    lat: -15.6014,
    lng: -56.0979,
    highlight: 'Pantanal Norte, Chapada dos Guimarães e águas de Nobres',
    cities: [
      { name: 'Cuiabá', lat: -15.6014, lng: -56.0979 },
      { name: 'Chapada dos Guimarães', lat: -15.4608, lng: -55.7497 },
      { name: 'Nobres', lat: -14.7219, lng: -56.3275 },
    ],
  },
  {
    code: 'MS',
    name: 'Mato Grosso do Sul',
    region: 'Centro-Oeste',
    capital: 'Campo Grande',
    lat: -20.4697,
    lng: -54.6201,
    highlight: 'Rios transparentes de Bonito e biodiversidade do Pantanal Sul',
    cities: [
      { name: 'Campo Grande', lat: -20.4697, lng: -54.6201 },
      { name: 'Bonito', lat: -21.1261, lng: -56.4836 },
      { name: 'Corumbá', lat: -19.0089, lng: -57.6531 },
    ],
  },
  {
    code: 'MG',
    name: 'Minas Gerais',
    region: 'Sudeste',
    capital: 'Belo Horizonte',
    lat: -19.9167,
    lng: -43.9345,
    highlight: 'Inhotim, cidades históricas barrocas, Serra da Canastra e culinária mineira',
    cities: [
      { name: 'Belo Horizonte', lat: -19.9167, lng: -43.9345 },
      { name: 'Ouro Preto', lat: -20.3856, lng: -43.5036 },
      { name: 'Tiradentes', lat: -21.11, lng: -44.1783 },
      { name: 'Brumadinho', lat: -20.1419, lng: -44.2014 },
      { name: 'Capitólio', lat: -20.6144, lng: -46.0497 },
    ],
  },
  {
    code: 'PA',
    name: 'Pará',
    region: 'Norte',
    capital: 'Belém',
    lat: -1.4558,
    lng: -48.5044,
    highlight: 'Mercado Ver-o-Peso, Ilha do Marajó e Alter do Chão',
    cities: [
      { name: 'Belém', lat: -1.4558, lng: -48.5044 },
      { name: 'Alter do Chão', lat: -2.5025, lng: -54.9531 },
      { name: 'Santarém', lat: -2.4431, lng: -54.7083 },
    ],
  },
  {
    code: 'PB',
    name: 'Paraíba',
    region: 'Nordeste',
    capital: 'João Pessoa',
    lat: -7.1195,
    lng: -34.845,
    highlight: 'Ponta do Seixas, pôr do sol do Jacaré e Lajedo de Pai Mateus',
    cities: [
      { name: 'João Pessoa', lat: -7.1195, lng: -34.845 },
      { name: 'Campina Grande', lat: -7.2306, lng: -35.8811 },
      { name: 'Conde', lat: -7.2597, lng: -34.9078 },
    ],
  },
  {
    code: 'PR',
    name: 'Paraná',
    region: 'Sul',
    capital: 'Curitiba',
    lat: -25.4284,
    lng: -49.2733,
    highlight: 'Cataratas do Iguaçu, Museu Oscar Niemeyer e Ilha do Mel',
    cities: [
      { name: 'Curitiba', lat: -25.4284, lng: -49.2733 },
      { name: 'Foz do Iguaçu', lat: -25.5163, lng: -54.5854 },
      { name: 'Morretes', lat: -25.4756, lng: -48.8342 },
    ],
  },
  {
    code: 'PE',
    name: 'Pernambuco',
    region: 'Nordeste',
    capital: 'Recife',
    lat: -8.0476,
    lng: -34.877,
    highlight: 'Olinda histórica, Instituto Brennand, Porto de Galinhas e Noronha',
    cities: [
      { name: 'Recife', lat: -8.0476, lng: -34.877 },
      { name: 'Olinda', lat: -8.0089, lng: -34.8553 },
      { name: 'Porto de Galinhas', lat: -8.5067, lng: -35.0022 },
      { name: 'Fernando de Noronha', lat: -3.8549, lng: -32.4241 },
    ],
  },
  {
    code: 'PI',
    name: 'Piauí',
    region: 'Nordeste',
    capital: 'Teresina',
    lat: -5.0919,
    lng: -42.8034,
    highlight: 'Serra da Capivara e Delta do Parnaíba',
    cities: [
      { name: 'Teresina', lat: -5.0919, lng: -42.8034 },
      { name: 'Parnaíba', lat: -2.9056, lng: -41.7769 },
      { name: 'São Raimundo Nonato', lat: -9.0153, lng: -42.6994 },
    ],
  },
  {
    code: 'RJ',
    name: 'Rio de Janeiro',
    region: 'Sudeste',
    capital: 'Rio de Janeiro',
    lat: -22.9068,
    lng: -43.1729,
    highlight: 'Cristo Redentor, Paraty colonial, Búzios e Serra Fluminense',
    cities: [
      { name: 'Rio de Janeiro', lat: -22.9068, lng: -43.1729 },
      { name: 'Paraty', lat: -23.2178, lng: -44.7131 },
      { name: 'Armação dos Búzios', lat: -22.7469, lng: -41.8817 },
      { name: 'Petrópolis', lat: -22.5046, lng: -43.1785 },
      { name: 'Arraial do Cabo', lat: -22.9661, lng: -42.0278 },
    ],
  },
  {
    code: 'RN',
    name: 'Rio Grande do Norte',
    region: 'Nordeste',
    capital: 'Natal',
    lat: -5.7793,
    lng: -35.2009,
    highlight: 'Praia da Pipa, dunas de Genipabu e São Miguel do Gostoso',
    cities: [
      { name: 'Natal', lat: -5.7793, lng: -35.2009 },
      { name: 'Pipa', lat: -6.2289, lng: -35.0456 },
      { name: 'São Miguel do Gostoso', lat: -5.1253, lng: -35.6361 },
    ],
  },
  {
    code: 'RS',
    name: 'Rio Grande do Sul',
    region: 'Sul',
    capital: 'Porto Alegre',
    lat: -30.0346,
    lng: -51.2177,
    highlight: 'Serra Gaúcha, Vale dos Vinhedos e cânions de Cambará do Sul',
    cities: [
      { name: 'Porto Alegre', lat: -30.0346, lng: -51.2177 },
      { name: 'Gramado', lat: -29.3746, lng: -50.8764 },
      { name: 'Bento Gonçalves', lat: -29.1667, lng: -51.5167 },
      { name: 'Cambará do Sul', lat: -29.0478, lng: -50.1444 },
    ],
  },
  {
    code: 'RO',
    name: 'Rondônia',
    region: 'Norte',
    capital: 'Porto Velho',
    lat: -8.7612,
    lng: -63.9004,
    highlight: 'Estrada de Ferro Madeira-Mamoré e rios amazônicos',
    cities: [
      { name: 'Porto Velho', lat: -8.7612, lng: -63.9004 },
      { name: 'Ji-Paraná', lat: -10.8778, lng: -61.9517 },
    ],
  },
  {
    code: 'RR',
    name: 'Roraima',
    region: 'Norte',
    capital: 'Boa Vista',
    lat: 2.8235,
    lng: -60.6758,
    highlight: 'Monte Roraima e lavrado amazônico',
    cities: [{ name: 'Boa Vista', lat: 2.8235, lng: -60.6758 }],
  },
  {
    code: 'SC',
    name: 'Santa Catarina',
    region: 'Sul',
    capital: 'Florianópolis',
    lat: -27.5954,
    lng: -48.548,
    highlight: 'Praias de Florianópolis, Serra do Rio do Rastro e Vale Europeu',
    cities: [
      { name: 'Florianópolis', lat: -27.5954, lng: -48.548 },
      { name: 'Balneário Camboriú', lat: -26.9926, lng: -48.6352 },
      { name: 'Blumenau', lat: -26.9194, lng: -49.0661 },
      { name: 'Urubici', lat: -28.0156, lng: -49.5917 },
    ],
  },
  {
    code: 'SP',
    name: 'São Paulo',
    region: 'Sudeste',
    capital: 'São Paulo',
    lat: -23.5505,
    lng: -46.6333,
    highlight: 'MASP, Pinacoteca, restaurantes premiados, Ilhabela e Campos do Jordão',
    cities: [
      { name: 'São Paulo', lat: -23.5505, lng: -46.6333 },
      { name: 'Campos do Jordão', lat: -22.7394, lng: -45.5914 },
      { name: 'Ilhabela', lat: -23.7781, lng: -45.3581 },
      { name: 'Santos', lat: -23.9608, lng: -46.3336 },
      { name: 'Campinas', lat: -22.9099, lng: -47.0626 },
    ],
  },
  {
    code: 'SE',
    name: 'Sergipe',
    region: 'Nordeste',
    capital: 'Aracaju',
    lat: -10.9472,
    lng: -37.0731,
    highlight: 'Cânions do Xingó e Orla de Atalaia',
    cities: [
      { name: 'Aracaju', lat: -10.9472, lng: -37.0731 },
      { name: 'Canindé de São Francisco', lat: -9.6431, lng: -37.7894 },
    ],
  },
  {
    code: 'TO',
    name: 'Tocantins',
    region: 'Norte',
    capital: 'Palmas',
    lat: -10.184,
    lng: -48.3336,
    highlight: 'Fervedouros e dunas douradas do Jalapão',
    cities: [
      { name: 'Palmas', lat: -10.184, lng: -48.3336 },
      { name: 'Mateiros (Jalapão)', lat: -10.5472, lng: -46.4214 },
    ],
  },
];

export const CONTINENTS: ContinentInfo[] = [
  {
    id: 'America do Sul',
    name: 'América do Sul',
    tagline: 'Cordilheiras, vinhedos, centros históricos e gastronomia vibrante',
    accentHex: '#059669',
    cardBg: 'from-emerald-500 to-teal-600',
    image: DESTINATION_IMAGES.americas,
  },
  {
    id: 'America do Norte',
    name: 'América do Norte',
    tagline: 'Metrópoles icônicas, parques nacionais e cena cultural mundial',
    accentHex: '#0284c7',
    cardBg: 'from-sky-500 to-blue-600',
    image: DESTINATION_IMAGES.americas,
  },
  {
    id: 'America Central',
    name: 'América Central e Caribe',
    tagline: 'Mar azul-turquesa, vulcões tropicais e arquitetura colonial',
    accentHex: '#ea580c',
    cardBg: 'from-orange-500 to-rose-500',
    image: DESTINATION_IMAGES.americas,
  },
  {
    id: 'Europa',
    name: 'Europa',
    tagline: 'Museus milenares, cafés históricos e vilarejos coloridos',
    accentHex: '#4f46e5',
    cardBg: 'from-indigo-500 to-blue-600',
    image: DESTINATION_IMAGES.europa,
  },
  {
    id: 'Asia',
    name: 'Ásia',
    tagline: 'Templos ancestrais, culinária de rua e cidades futuristas',
    accentHex: '#e11d48',
    cardBg: 'from-rose-500 to-amber-500',
    image: DESTINATION_IMAGES.asia,
  },
  {
    id: 'Africa',
    name: 'África',
    tagline: 'Mercados especiados, safáris, costas dramáticas e história viva',
    accentHex: '#d97706',
    cardBg: 'from-amber-500 to-orange-600',
    image: DESTINATION_IMAGES.africaOceania,
  },
  {
    id: 'Oceania',
    name: 'Oceania',
    tagline: 'Baías luminosas, recifes de coral e paisagens cinematográficas',
    accentHex: '#0891b2',
    cardBg: 'from-cyan-500 to-teal-600',
    image: DESTINATION_IMAGES.africaOceania,
  },
];

export const COUNTRIES: CountryInfo[] = [
  // América do Sul
  {
    code: 'AR',
    name: 'Argentina',
    continent: 'América do Sul',
    flag: '🇦🇷',
    accentHex: '#0284c7',
    image: DESTINATION_IMAGES.americas,
    lat: -34.6037,
    lng: -58.3816,
    cities: [
      { name: 'Buenos Aires', lat: -34.6037, lng: -58.3816 },
      { name: 'Mendoza', lat: -32.8895, lng: -68.8458 },
      { name: 'Bariloche', lat: -41.1335, lng: -71.3103 },
      { name: 'Ushuaia', lat: -54.8019, lng: -68.303 },
    ],
  },
  {
    code: 'CL',
    name: 'Chile',
    continent: 'América do Sul',
    flag: '🇨🇱',
    accentHex: '#dc2626',
    image: DESTINATION_IMAGES.americas,
    lat: -33.4489,
    lng: -70.6693,
    cities: [
      { name: 'Santiago', lat: -33.4489, lng: -70.6693 },
      { name: 'San Pedro de Atacama', lat: -22.9087, lng: -68.1997 },
      { name: 'Valparaíso', lat: -33.0472, lng: -71.6127 },
      { name: 'Puerto Natales', lat: -51.7299, lng: -72.506 },
    ],
  },
  {
    code: 'CO',
    name: 'Colômbia',
    continent: 'América do Sul',
    flag: '🇨🇴',
    accentHex: '#d97706',
    image: DESTINATION_IMAGES.americas,
    lat: 4.711,
    lng: -74.0721,
    cities: [
      { name: 'Cartagena', lat: 10.391, lng: -75.4794 },
      { name: 'Bogotá', lat: 4.711, lng: -74.0721 },
      { name: 'Medellín', lat: 6.2476, lng: -75.5658 },
    ],
  },
  {
    code: 'PE',
    name: 'Peru',
    continent: 'América do Sul',
    flag: '🇵🇪',
    accentHex: '#e11d48',
    image: DESTINATION_IMAGES.americas,
    lat: -12.0464,
    lng: -77.0428,
    cities: [
      { name: 'Lima', lat: -12.0464, lng: -77.0428 },
      { name: 'Cusco', lat: -13.5319, lng: -71.9675 },
      { name: 'Arequipa', lat: -16.409, lng: -71.5375 },
    ],
  },
  {
    code: 'UY',
    name: 'Uruguai',
    continent: 'América do Sul',
    flag: '🇺🇾',
    accentHex: '#0ea5e9',
    image: DESTINATION_IMAGES.americas,
    lat: -34.9011,
    lng: -56.1645,
    cities: [
      { name: 'Montevidéu', lat: -34.9011, lng: -56.1645 },
      { name: 'Punta del Este', lat: -34.9667, lng: -54.95 },
      { name: 'Colônia do Sacramento', lat: -34.4626, lng: -57.84 },
    ],
  },

  // América do Norte
  {
    code: 'US',
    name: 'Estados Unidos',
    continent: 'América do Norte',
    flag: '🇺🇸',
    accentHex: '#2563eb',
    image: DESTINATION_IMAGES.americas,
    lat: 40.7128,
    lng: -74.006,
    cities: [
      { name: 'Nova York', lat: 40.7128, lng: -74.006 },
      { name: 'São Francisco', lat: 37.7749, lng: -122.4194 },
      { name: 'Los Angeles', lat: 34.0522, lng: -118.2437 },
      { name: 'Miami', lat: 25.7617, lng: -80.1918 },
      { name: 'Chicago', lat: 41.8781, lng: -87.6298 },
      { name: 'Orlando', lat: 28.5383, lng: -81.3792 },
    ],
  },
  {
    code: 'CA',
    name: 'Canadá',
    continent: 'América do Norte',
    flag: '🇨🇦',
    accentHex: '#e11d48',
    image: DESTINATION_IMAGES.americas,
    lat: 43.6532,
    lng: -79.3832,
    cities: [
      { name: 'Toronto', lat: 43.6532, lng: -79.3832 },
      { name: 'Vancouver', lat: 49.2827, lng: -123.1207 },
      { name: 'Montreal', lat: 45.5017, lng: -73.5673 },
      { name: 'Banff', lat: 51.1784, lng: -115.5708 },
    ],
  },
  {
    code: 'MX',
    name: 'México',
    continent: 'América do Norte',
    flag: '🇲🇽',
    accentHex: '#059669',
    image: DESTINATION_IMAGES.americas,
    lat: 19.4326,
    lng: -99.1332,
    cities: [
      { name: 'Cidade do México', lat: 19.4326, lng: -99.1332 },
      { name: 'Cancún', lat: 21.1619, lng: -86.8515 },
      { name: 'Oaxaca', lat: 17.0732, lng: -96.7266 },
      { name: 'Tulum', lat: 20.2114, lng: -87.4654 },
    ],
  },

  // América Central e Caribe
  {
    code: 'CR',
    name: 'Costa Rica',
    continent: 'América Central e Caribe',
    flag: '🇨🇷',
    accentHex: '#059669',
    image: DESTINATION_IMAGES.americas,
    lat: 9.9281,
    lng: -84.0907,
    cities: [
      { name: 'San José', lat: 9.9281, lng: -84.0907 },
      { name: 'La Fortuna', lat: 10.4678, lng: -84.6427 },
      { name: 'Manuel Antonio', lat: 9.3923, lng: -84.1367 },
    ],
  },
  {
    code: 'PA',
    name: 'Panamá',
    continent: 'América Central e Caribe',
    flag: '🇵🇦',
    accentHex: '#0284c7',
    image: DESTINATION_IMAGES.americas,
    lat: 8.9824,
    lng: -79.5199,
    cities: [
      { name: 'Cidade do Panamá', lat: 8.9824, lng: -79.5199 },
      { name: 'Bocas del Toro', lat: 9.3406, lng: -82.2419 },
    ],
  },
  {
    code: 'DO',
    name: 'República Dominicana',
    continent: 'América Central e Caribe',
    flag: '🇩🇴',
    accentHex: '#0891b2',
    image: DESTINATION_IMAGES.americas,
    lat: 18.4861,
    lng: -69.9312,
    cities: [
      { name: 'Punta Cana', lat: 18.5601, lng: -68.3725 },
      { name: 'Santo Domingo', lat: 18.4861, lng: -69.9312 },
    ],
  },

  // Europa
  {
    code: 'PT',
    name: 'Portugal',
    continent: 'Europa',
    flag: '🇵🇹',
    accentHex: '#059669',
    image: DESTINATION_IMAGES.europa,
    lat: 38.7223,
    lng: -9.1393,
    cities: [
      { name: 'Lisboa', lat: 38.7223, lng: -9.1393 },
      { name: 'Porto', lat: 41.1579, lng: -8.6291 },
      { name: 'Sintra', lat: 38.8029, lng: -9.3817 },
      { name: 'Faro', lat: 37.0194, lng: -7.9304 },
    ],
  },
  {
    code: 'ES',
    name: 'Espanha',
    continent: 'Europa',
    flag: '🇪🇸',
    accentHex: '#e11d48',
    image: DESTINATION_IMAGES.europa,
    lat: 40.4168,
    lng: -3.7038,
    cities: [
      { name: 'Madri', lat: 40.4168, lng: -3.7038 },
      { name: 'Barcelona', lat: 41.3874, lng: 2.1686 },
      { name: 'Sevilha', lat: 37.3891, lng: -5.9845 },
      { name: 'Valência', lat: 39.4699, lng: -0.3763 },
    ],
  },
  {
    code: 'FR',
    name: 'França',
    continent: 'Europa',
    flag: '🇫🇷',
    accentHex: '#2563eb',
    image: DESTINATION_IMAGES.europa,
    lat: 48.8566,
    lng: 2.3522,
    cities: [
      { name: 'Paris', lat: 48.8566, lng: 2.3522 },
      { name: 'Nice', lat: 43.7102, lng: 7.262 },
      { name: 'Lyon', lat: 45.764, lng: 4.8357 },
      { name: 'Bordeaux', lat: 44.8378, lng: -0.5792 },
    ],
  },
  {
    code: 'IT',
    name: 'Itália',
    continent: 'Europa',
    flag: '🇮🇹',
    accentHex: '#16a34a',
    image: DESTINATION_IMAGES.europa,
    lat: 41.9028,
    lng: 12.4964,
    cities: [
      { name: 'Roma', lat: 41.9028, lng: 12.4964 },
      { name: 'Florença', lat: 43.7696, lng: 11.2558 },
      { name: 'Veneza', lat: 45.4408, lng: 12.3155 },
      { name: 'Milão', lat: 45.4642, lng: 9.19 },
      { name: 'Nápoles', lat: 40.8518, lng: 14.2681 },
    ],
  },
  {
    code: 'GB',
    name: 'Reino Unido',
    continent: 'Europa',
    flag: '🇬🇧',
    accentHex: '#4f46e5',
    image: DESTINATION_IMAGES.europa,
    lat: 51.5072,
    lng: -0.1276,
    cities: [
      { name: 'Londres', lat: 51.5072, lng: -0.1276 },
      { name: 'Edimburgo', lat: 55.9533, lng: -3.1883 },
      { name: 'Oxford', lat: 51.752, lng: -1.2577 },
    ],
  },
  {
    code: 'GR',
    name: 'Grécia',
    continent: 'Europa',
    flag: '🇬🇷',
    accentHex: '#0284c7',
    image: DESTINATION_IMAGES.europa,
    lat: 37.9838,
    lng: 23.7275,
    cities: [
      { name: 'Atenas', lat: 37.9838, lng: 23.7275 },
      { name: 'Santorini', lat: 36.3932, lng: 25.4615 },
      { name: 'Míconos', lat: 37.4467, lng: 25.3289 },
    ],
  },
  {
    code: 'DE',
    name: 'Alemanha',
    continent: 'Europa',
    flag: '🇩🇪',
    accentHex: '#d97706',
    image: DESTINATION_IMAGES.europa,
    lat: 52.52,
    lng: 13.405,
    cities: [
      { name: 'Berlim', lat: 52.52, lng: 13.405 },
      { name: 'Munique', lat: 48.1351, lng: 11.582 },
      { name: 'Hamburgo', lat: 53.5511, lng: 9.9937 },
    ],
  },
  {
    code: 'NL',
    name: 'Países Baixos',
    continent: 'Europa',
    flag: '🇳🇱',
    accentHex: '#ea580c',
    image: DESTINATION_IMAGES.europa,
    lat: 52.3676,
    lng: 4.9041,
    cities: [
      { name: 'Amsterdã', lat: 52.3676, lng: 4.9041 },
      { name: 'Roterdã', lat: 51.9244, lng: 4.4777 },
    ],
  },

  // Ásia
  {
    code: 'JP',
    name: 'Japão',
    continent: 'Ásia',
    flag: '🇯🇵',
    accentHex: '#e11d48',
    image: DESTINATION_IMAGES.asia,
    lat: 35.6762,
    lng: 139.6503,
    cities: [
      { name: 'Tóquio', lat: 35.6762, lng: 139.6503 },
      { name: 'Quioto', lat: 35.0116, lng: 135.7681 },
      { name: 'Osaka', lat: 34.6937, lng: 135.5023 },
      { name: 'Hiroshima', lat: 34.3853, lng: 132.4553 },
    ],
  },
  {
    code: 'TH',
    name: 'Tailândia',
    continent: 'Ásia',
    flag: '🇹🇭',
    accentHex: '#d97706',
    image: DESTINATION_IMAGES.asia,
    lat: 13.7563,
    lng: 100.5018,
    cities: [
      { name: 'Bangkok', lat: 13.7563, lng: 100.5018 },
      { name: 'Chiang Mai', lat: 18.7883, lng: 98.9853 },
      { name: 'Phuket', lat: 7.8804, lng: 98.3923 },
    ],
  },
  {
    code: 'KR',
    name: 'Coreia do Sul',
    continent: 'Ásia',
    flag: '🇰🇷',
    accentHex: '#2563eb',
    image: DESTINATION_IMAGES.asia,
    lat: 37.5665,
    lng: 126.978,
    cities: [
      { name: 'Seul', lat: 37.5665, lng: 126.978 },
      { name: 'Busan', lat: 35.1796, lng: 129.0756 },
    ],
  },
  {
    code: 'IN',
    name: 'Índia',
    continent: 'Ásia',
    flag: '🇮🇳',
    accentHex: '#ea580c',
    image: DESTINATION_IMAGES.asia,
    lat: 28.6139,
    lng: 77.209,
    cities: [
      { name: 'Nova Délhi', lat: 28.6139, lng: 77.209 },
      { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
      { name: 'Agra', lat: 27.1767, lng: 78.0081 },
    ],
  },
  {
    code: 'ID',
    name: 'Indonésia',
    continent: 'Ásia',
    flag: '🇮🇩',
    accentHex: '#059669',
    image: DESTINATION_IMAGES.asia,
    lat: -8.3405,
    lng: 115.092,
    cities: [
      { name: 'Bali (Ubud)', lat: -8.5069, lng: 115.2625 },
      { name: 'Jacarta', lat: -6.2088, lng: 106.8456 },
    ],
  },

  // África
  {
    code: 'MA',
    name: 'Marrocos',
    continent: 'África',
    flag: '🇲🇦',
    accentHex: '#d97706',
    image: DESTINATION_IMAGES.africaOceania,
    lat: 31.6295,
    lng: -7.9811,
    cities: [
      { name: 'Marrakech', lat: 31.6295, lng: -7.9811 },
      { name: 'Fez', lat: 34.0181, lng: -5.0078 },
      { name: 'Chefchaouen', lat: 35.1688, lng: -5.2636 },
    ],
  },
  {
    code: 'ZA',
    name: 'África do Sul',
    continent: 'África',
    flag: '🇿🇦',
    accentHex: '#059669',
    image: DESTINATION_IMAGES.africaOceania,
    lat: -33.9249,
    lng: 18.4241,
    cities: [
      { name: 'Cidade do Cabo', lat: -33.9249, lng: 18.4241 },
      { name: 'Joanesburgo', lat: -26.2041, lng: 28.0473 },
    ],
  },
  {
    code: 'EG',
    name: 'Egito',
    continent: 'África',
    flag: '🇪🇬',
    accentHex: '#b45309',
    image: DESTINATION_IMAGES.africaOceania,
    lat: 30.0444,
    lng: 31.2357,
    cities: [
      { name: 'Cairo', lat: 30.0444, lng: 31.2357 },
      { name: 'Luxor', lat: 25.6872, lng: 32.6396 },
    ],
  },

  // Oceania
  {
    code: 'AU',
    name: 'Austrália',
    continent: 'Oceania',
    flag: '🇦🇺',
    accentHex: '#0284c7',
    image: DESTINATION_IMAGES.africaOceania,
    lat: -33.8688,
    lng: 151.2093,
    cities: [
      { name: 'Sydney', lat: -33.8688, lng: 151.2093 },
      { name: 'Melbourne', lat: -37.8136, lng: 144.9631 },
      { name: 'Gold Coast', lat: -28.0167, lng: 153.4 },
    ],
  },
  {
    code: 'NZ',
    name: 'Nova Zelândia',
    continent: 'Oceania',
    flag: '🇳🇿',
    accentHex: '#0891b2',
    image: DESTINATION_IMAGES.africaOceania,
    lat: -36.8509,
    lng: 174.7645,
    cities: [
      { name: 'Auckland', lat: -36.8509, lng: 174.7645 },
      { name: 'Queenstown', lat: -45.0312, lng: 168.6626 },
    ],
  },
];

export function getCountryCoverImage(country: string, continent?: string): string {
  if (country.toLowerCase() === 'brasil') return DESTINATION_IMAGES.brasil;
  const matched = COUNTRIES.find(
    (c) => c.name.toLowerCase() === country.toLowerCase()
  );
  if (matched) return matched.image;
  const cont = (continent || '').toLowerCase();
  if (cont.includes('europa')) return DESTINATION_IMAGES.europa;
  if (cont.includes('ásia') || cont.includes('asia')) return DESTINATION_IMAGES.asia;
  if (cont.includes('áfrica') || cont.includes('africa') || cont.includes('oceania')) {
    return DESTINATION_IMAGES.africaOceania;
  }
  return DESTINATION_IMAGES.americas;
}

export function countryCodeToFlag(countryCode?: string): string {
  if (!countryCode) return '';
  const cleaned = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cleaned)) return '';
  return String.fromCodePoint(
    127397 + cleaned.charCodeAt(0),
    127397 + cleaned.charCodeAt(1)
  );
}

export function getCountryFlag(country: string, countryCode?: string): string {
  if (countryCode) {
    const dynamicFlag = countryCodeToFlag(countryCode);
    if (dynamicFlag) return dynamicFlag;
  }
  if (country.toLowerCase() === 'brasil') return '🇧🇷';
  if (
    country.toLowerCase().includes('vatican') ||
    country.toLowerCase().includes('santa sé')
  ) {
    return '🇻🇦';
  }
  const matched = COUNTRIES.find(
    (c) => c.name.toLowerCase() === country.toLowerCase()
  );
  return matched?.flag || '🌍';
}
