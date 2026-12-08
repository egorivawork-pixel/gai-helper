export const categories = [
  { id: 'koap', title: 'КоАП РФ', subtitle: 'Составы и статьи', icon: 'scale', color: 'blue' },
  { id: 'pdd', title: 'ПДД', subtitle: 'Правила и приложения', icon: 'car-front', color: 'teal' },
  { id: 'gost', title: 'ГОСТ и стандарты', subtitle: 'Дороги, знаки, разметка', icon: 'ruler', color: 'violet' },
  { id: 'orders', title: 'Приказы и НПА', subtitle: 'Федеральные и ведомственные акты', icon: 'landmark', color: 'amber' },
  { id: 'guides', title: 'Порядок действий', subtitle: 'Памятки и чек-листы', icon: 'list-checks', color: 'green' },
  { id: 'signs', title: 'Знаки и разметка', subtitle: 'Приложения к ПДД', icon: 'traffic-cone', color: 'rose' },
  { id: 'forms', title: 'Формы и шаблоны', subtitle: 'Черновики и рабочие записи', icon: 'file-pen-line', color: 'slate' },
];

export const categoryById = (id) => categories.find((category) => category.id === id);
