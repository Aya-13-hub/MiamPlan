from decimal import Decimal

# unité normalisée -> (famille, facteur vers l'unité de base de la famille)
_UNITS = {
    "mg": ("masse", Decimal("0.001")),
    "g": ("masse", Decimal("1")),
    "kg": ("masse", Decimal("1000")),
    "ml": ("volume", Decimal("1")),
    "cl": ("volume", Decimal("10")),
    "dl": ("volume", Decimal("100")),
    "l": ("volume", Decimal("1000")),
    "c. à soupe": ("volume", Decimal("15")),
    "c. à café": ("volume", Decimal("5")),
}
_BASE = {"masse": "g", "volume": "ml"}
_ALIASES = {
    "gr": "g", "gramme": "g", "grammes": "g",
    "kilo": "kg", "kilos": "kg", "kilogramme": "kg", "kilogrammes": "kg",
    "litre": "l", "litres": "l", "millilitre": "ml", "millilitres": "ml",
    "cuillère à soupe": "c. à soupe", "cuillères à soupe": "c. à soupe",
    "cuillère à café": "c. à café", "cuillères à café": "c. à café",
}


def normalize(quantity, unit):
    """Retourne (clé de regroupement, quantité, unité d'affichage).

    Les unités d'une même famille (g/kg, ml/l...) sont ramenées à l'unité de base.
    Les autres unités (pièce, pincée...) ne sont jamais converties ni mélangées.
    """
    key = " ".join((unit or "").lower().split())
    key = _ALIASES.get(key, key)
    if key in _UNITS:
        family, factor = _UNITS[key]
        return "~" + family, quantity * factor, _BASE[family]
    return key, quantity, unit


def pretty(quantity, unit):
    """Affichage plus lisible : 1500 g -> 1,5 kg ; 2000 ml -> 2 l."""
    if unit == "g" and quantity >= 1000:
        return quantity / 1000, "kg"
    if unit == "ml" and quantity >= 1000:
        return quantity / 1000, "l"
    return quantity, unit
