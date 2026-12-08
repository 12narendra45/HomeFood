/**
 * src/data/fallbackMenu.js
 * ----------------------------------------------------
 * Mirrors the 6 seed dishes in backend/schema.sql.
 * Used automatically if the Express API is offline during UI preview.
 */

export const FALLBACK_MENU = [
  {
    menuAvailabilityId: 1,
    menuItemId: 1,
    name: 'Regular Andhra Meal',
    description:
      'Steamed Sona Masoori Rice with Ghee, Tomato Pappu, Gongura Chutney, Okra Fry, Rasam/Sambar & Crispy Papad.',
    category: 'lunch',
    price: 70,
    isVeg: true,
    portionSize: 'Serves 1',
    availableQuantity: 50,
    imageUrl: '/menu/1.png',
    isHot: true,
  },
  {
    menuAvailabilityId: 2,
    menuItemId: 2,
    name: 'Curd Rice Meal',
    description:
      'Creamy South Indian curd rice tempered with mustard, ginger, curry leaves & ruby pomegranate, served with pickle.',
    category: 'lunch',
    price: 50,
    isVeg: true,
    portionSize: 'Serves 1',
    availableQuantity: 30,
    imageUrl: '/menu/2.png',
    isHot: false,
  },
  {
    menuAvailabilityId: 3,
    menuItemId: 3,
    name: 'Tomato Rice Combo',
    description:
      'Vibrant spiced tomato rice garnished with roasted peanuts & fresh coriander, paired with cool cucumber-onion raita.',
    category: 'lunch',
    price: 60,
    isVeg: true,
    portionSize: 'Serves 1',
    availableQuantity: 25,
    imageUrl: '/menu/3.png',
    isHot: true,
  },
  {
    menuAvailabilityId: 4,
    menuItemId: 4,
    name: 'Andhra Chicken Curry Special',
    description:
      'Authentic spicy Andhra-style chicken curry (250g) slow-cooked with curry leaves & red chillies, served with steamed rice.',
    category: 'special',
    price: 120,
    isVeg: false,
    portionSize: 'Serves 1',
    availableQuantity: 20,
    imageUrl: '/menu/4.png',
    isHot: true,
  },
  {
    menuAvailabilityId: 5,
    menuItemId: 5,
    name: 'Idli & Vada Breakfast Combo',
    description:
      '3 fluffy steamed idlis and 1 crispy medu vada served with fresh coconut-peanut chutney and hot drumstick sambar.',
    category: 'breakfast',
    price: 45,
    isVeg: true,
    portionSize: 'Serves 1',
    availableQuantity: 40,
    imageUrl: '/menu/5.png',
    isHot: true,
  },
  {
    menuAvailabilityId: 6,
    menuItemId: 6,
    name: 'Chapati & Curry Meal',
    description:
      '3 soft hand-rolled wheat chapatis brushed with ghee, served with mixed vegetable kurma and fresh cucumber salad.',
    category: 'dinner',
    price: 65,
    isVeg: true,
    portionSize: 'Serves 1',
    availableQuantity: 40,
    imageUrl: '/menu/6.png',
    isHot: true,
  },
];

