from dataclasses import dataclass
from pathlib import Path

from app.domain.cards import CARDS, display_name

ROOT = Path(__file__).resolve().parents[2]
IMAGE_ROOT = ROOT / "assets" / "card_image"

# Historical trump numbers: VIII Justice, XI Strength.
MARSEILLE_NO = {
    "the_fool": 0,
    "the_magician": 1,
    "the_high_priestess": 2,
    "the_empress": 3,
    "the_emperor": 4,
    "the_hierophant": 5,
    "the_lovers": 6,
    "the_chariot": 7,
    "justice": 8,
    "the_hermit": 9,
    "wheel_of_fortune": 10,
    "strength": 11,
    "the_hanged_man": 12,
    "death": 13,
    "temperance": 14,
    "the_devil": 15,
    "the_tower": 16,
    "the_star": 17,
    "the_moon": 18,
    "the_sun": 19,
    "judgement": 20,
    "the_world": 21,
}


def _minors(prefix_of: dict[str, str], ext: str, skip: set[tuple[str, int]] | None = None) -> dict[str, str]:
    missing = skip or set()
    files: dict[str, str] = {}
    for suit_id, prefix in prefix_of.items():
        for number in range(1, 15):
            if (suit_id, number) in missing:
                continue
            files[f"{suit_id}_{number:02d}"] = f"{prefix}{number:02d}.{ext}"
    return files


def _marseille_files() -> dict[str, str]:
    return {card_id: Path(card.image).name for card_id, card in CARDS.items()}


_LATIN = {"wands": "Wands", "cups": "Cups", "swords": "Swords", "pentacles": "Pents"}
_RWS_MAJOR = {
    "the_fool": "00_Fool.jpg",
    "the_magician": "01_Magician.jpg",
    "the_high_priestess": "02_High_Priestess.jpg",
    "the_empress": "03_Empress.jpg",
    "the_emperor": "04_Emperor.jpg",
    "the_hierophant": "05_Hierophant.jpg",
    "the_lovers": "06_Lovers.jpg",
    "the_chariot": "07_Chariot.jpg",
    "strength": "08_Strength.jpg",
    "the_hermit": "09_Hermit.jpg",
    "wheel_of_fortune": "10_Wheel_of_Fortune.jpg",
    "justice": "11_Justice.jpg",
    "the_hanged_man": "12_Hanged_Man.jpg",
    "death": "13_Death.jpg",
    "temperance": "14_Temperance.jpg",
    "the_devil": "15_Devil.jpg",
    "the_tower": "16_Tower.jpg",
    "the_star": "17_Star.jpg",
    "the_moon": "18_Moon.jpg",
    "the_sun": "19_Sun.jpg",
    "judgement": "20_Judgement.jpg",
    "the_world": "21_World.jpg",
}
_WIRTH = {
    "the_fool": "00_Le_Fou.jpg",
    "the_magician": "01_Le_Bateleur.jpg",
    "the_high_priestess": "02_La_Papesse.jpg",
    "the_empress": "03_L_Imperatrice.jpg",
    "the_emperor": "04_L_Empereur.jpg",
    "the_hierophant": "05_Le_Pape.jpg",
    "the_lovers": "06_L_Amoureux.jpg",
    "the_chariot": "07_Le_Chariot.jpg",
    "justice": "08_La_Justice.jpg",
    "the_hermit": "09_L_Ermite.jpg",
    "wheel_of_fortune": "10_La_Roue_de_Fortune.jpg",
    "strength": "11_La_Force.jpg",
    "the_hanged_man": "12_Le_Pendu.jpg",
    "death": "13_La_Mort.jpg",
    "temperance": "14_La_Temperance.jpg",
    "the_devil": "15_Le_Diable.jpg",
    "the_tower": "16_Le_Feu_du_Ciel.jpg",
    "the_star": "17_Les_Etoiles.jpg",
    "the_moon": "18_La_Lune.jpg",
    "the_sun": "19_Le_Soleil.jpg",
    "judgement": "20_Le_Jugement.jpg",
    "the_world": "21_Le_Monde.jpg",
}
_VIEVILLE_MAJOR = {
    "the_fool": "00_Le_Mat.jpg",
    "the_magician": "01_Le_Bateleur.jpg",
    "the_high_priestess": "02_La_Papesse.jpg",
    "the_empress": "03_L_Imperatrice.jpg",
    "the_emperor": "04_L_Empereur.jpg",
    "the_hierophant": "05_Le_Pape.jpg",
    "the_lovers": "06_L_Amoureux.jpg",
    "justice": "07_La_Justice.jpg",
    "the_chariot": "08_Le_Chariot.jpg",
    "strength": "09_La_Force.jpg",
    "wheel_of_fortune": "10_La_Roue_de_Fortune.jpg",
    "the_hermit": "11_L_Ermite.jpg",
    "the_hanged_man": "12_Le_Pendu.jpg",
    "death": "13_La_Mort.jpg",
    "temperance": "14_Temperance.jpg",
    "the_devil": "15_Le_Diable.jpg",
    "the_tower": "16_La_Maison_Dieu.jpg",
    "the_star": "17_L_Etoile.jpg",
    "the_moon": "18_La_Lune.jpg",
    "the_sun": "19_Le_Soleil.jpg",
    "judgement": "20_Le_Jugement.jpg",
    "the_world": "21_Le_Monde.jpg",
}
_VISCONTI_MAJOR = {
    "the_fool": "00_Fool.jpg",
    "the_magician": "01_Magician.jpg",
    "the_high_priestess": "02_High_Priestess.jpg",
    "the_empress": "03_Empress.jpg",
    "the_emperor": "04_Emperor.jpg",
    "the_hierophant": "05_Hierophant.jpg",
    "the_lovers": "06_Lovers.jpg",
    "the_chariot": "07_Chariot.jpg",
    "justice": "08_Justice.jpg",
    "the_hermit": "09_Hermit.jpg",
    "wheel_of_fortune": "10_Wheel_of_Fortune.jpg",
    "strength": "11_Strength.jpg",
    "the_hanged_man": "12_Hanged_Man.jpg",
    "death": "13_Death.jpg",
    "temperance": "14_Temperance.jpg",
    "the_star": "17_Star.jpg",
    "the_moon": "18_Moon.jpg",
    "the_sun": "19_Sun.jpg",
    "judgement": "20_Judgement.jpg",
    "the_world": "21_World.jpg",
}
# Grand Etteilla titles, matched to the Marseille card each one stands in for.
# Cards 49 (Ace of Cups), 63 (Ace of Swords) and 78 (Fool) are not in the scan set.
_ETTEILLA = {
    "the_hierophant": "01_Etteilla.jpg",
    "the_sun": "02_Eclaircissement.jpg",
    "the_moon": "03_Propos.jpg",
    "the_star": "04_Depouillement.jpg",
    "the_world": "05_Voyage.jpg",
    "the_empress": "06_Nuit.jpg",
    "the_emperor": "07_Appui.jpg",
    "the_high_priestess": "08_Etteilla.jpg",
    "justice": "09_La_Justice.jpg",
    "temperance": "10_La_Temperance.jpg",
    "strength": "11_La_Force.jpg",
    "the_hanged_man": "12_La_Prudence.jpg",
    "the_lovers": "13_Mariage.jpg",
    "the_devil": "14_Force_Majeure.jpg",
    "the_magician": "15_Maladie.jpg",
    "judgement": "16_Le_Jugement_Dernier.jpg",
    "death": "17_La_Mort.jpg",
    "the_hermit": "18_Traitre.jpg",
    "the_tower": "19_Misere.jpg",
    "wheel_of_fortune": "20_Fortune.jpg",
    "the_chariot": "21_Dissension.jpg",
    "wands_14": "22_Homme_de_Campagne.jpg",
    "wands_13": "23_Femme_de_Campagne.jpg",
    "wands_12": "24_Depart.jpg",
    "wands_11": "25_Etranger.jpg",
    "wands_10": "26_Trahison.jpg",
    "wands_09": "27_Retard.jpg",
    "wands_08": "28_Campagne.jpg",
    "wands_07": "29_Pour_Parler.jpg",
    "wands_06": "30_Domestique.jpg",
    "wands_05": "31_Or.jpg",
    "wands_04": "32_Societe.jpg",
    "wands_03": "33_Entreprises.jpg",
    "wands_02": "34_Chagrin.jpg",
    "wands_01": "35_Naissance.jpg",
    "cups_14": "36_Homme_Blond.jpg",
    "cups_13": "37_Femme_Blonde.jpg",
    "cups_12": "38_Arrive.jpg",
    "cups_11": "39_Garcon_Blond.jpg",
    "cups_10": "40_La_Ville.jpg",
    "cups_09": "41_Victoire.jpg",
    "cups_08": "42_Fille_Blonde.jpg",
    "cups_07": "43_La_Pensee.jpg",
    "cups_06": "44_Le_Passe.jpg",
    "cups_05": "45_Heritage.jpg",
    "cups_04": "46_Ennui.jpg",
    "cups_03": "47_Reussite.jpg",
    "cups_02": "48_Amour.jpg",
    "swords_14": "50_Homme_de_Robe.jpg",
    "swords_13": "51_Veuvage.jpg",
    "swords_12": "52_Militaire.jpg",
    "swords_11": "53_Espion.jpg",
    "swords_10": "54_Pleurs.jpg",
    "swords_09": "55_Ecclesiastique.jpg",
    "swords_08": "56_Critique.jpg",
    "swords_07": "57_Esperance.jpg",
    "swords_06": "58_Route.jpg",
    "swords_05": "59_Perte.jpg",
    "swords_04": "60_Solitude.jpg",
    "swords_03": "61_Eloignement.jpg",
    "swords_02": "62_Amitie.jpg",
    "pentacles_14": "64_Homme_Brun.jpg",
    "pentacles_13": "65_Femme_Brune.jpg",
    "pentacles_12": "66_Utilite.jpg",
    "pentacles_11": "67_Garcon_Brun.jpg",
    "pentacles_10": "68_La_Maison.jpg",
    "pentacles_09": "69_Effet.jpg",
    "pentacles_08": "70_Fille_Brune.jpg",
    "pentacles_07": "71_Argent.jpg",
    "pentacles_06": "72_Le_Present.jpg",
    "pentacles_05": "73_Amant_Amante.jpg",
    "pentacles_04": "74_Un_Present.jpg",
    "pentacles_03": "75_Noble.jpg",
    "pentacles_02": "76_Ambarras.jpg",
    "pentacles_01": "77_Parfait_Contentement.jpg",
}


def _rws_named(ext: str = "jpg") -> dict[str, str]:
    files = {card_id: name if ext == "jpg" else name.replace(".jpg", f".{ext}") for card_id, name in _RWS_MAJOR.items()}
    files.update(_minors(_LATIN, ext))
    return files


def _sola_busca() -> dict[str, str]:
    files = {card_id: f"{number:02d}.jpg" for card_id, number in MARSEILLE_NO.items()}
    # 22-35 cups, 36-49 coins, 50-63 wands, 64-77 swords, each from ace to king.
    blocks = (("cups", 22), ("pentacles", 36), ("wands", 50), ("swords", 64))
    for suit_id, start in blocks:
        for offset in range(14):
            files[f"{suit_id}_{offset + 1:02d}"] = f"{start + offset:02d}.jpg"
    return files


def _nouveau() -> dict[str, str]:
    files = {}
    for card_id, number in MARSEILLE_NO.items():
        files[card_id] = "00_Excuse.jpg" if number == 0 else f"{number:02d}_Atout.jpg"
    files.update(_minors({"wands": "Clubs", "cups": "Hearts", "swords": "Spades", "pentacles": "Diamonds"}, "jpg"))
    return files


@dataclass(frozen=True)
class Deck:
    id: str
    name: str
    name_en: str
    files: dict[str, str]
    preview: str

    @property
    def cards(self) -> int:
        return len(self.files)


def _deck(deck_id: str, name: str, name_en: str, files: dict[str, str], preview: str = "the_fool") -> Deck:
    if preview not in files:
        preview = next(iter(files))
    return Deck(deck_id, name, name_en, files, preview)


DECKS: tuple[Deck, ...] = (
    _deck("rider-waite", "韦特", "Rider-Waite-Smith", _rws_named()),
    _deck("marseille", "马赛", "Tarot de Marseille", _marseille_files()),
    _deck("soimoi", "索莫伊", "Soimoi · Mike Koz", _rws_named()),
    _deck("visconti-sforza", "维斯康蒂", "Visconti-Sforza", {**_VISCONTI_MAJOR, **_minors(_LATIN, "jpg", {("cups", 14), ("pentacles", 12), ("swords", 3)})}),
    _deck("sola-busca", "索拉布斯卡", "Sola Busca", _sola_busca()),
    _deck("vieville", "维埃维尔", "Tarot de Viéville", {**_VIEVILLE_MAJOR, **_minors(_LATIN, "jpg")}),
    _deck("oswald-wirth", "维尔特", "Oswald Wirth", _WIRTH),
    _deck("etteilla", "艾特拉", "Grand Etteilla", _ETTEILLA, "the_magician"),
    _deck("tarot-nouveau", "新式塔罗", "Tarot Nouveau", _nouveau()),
)
BY_ID = {deck.id: deck for deck in DECKS}
DEFAULT_DECK = "rider-waite"


def public_decks() -> list[dict]:
    return [
        {
            "id": deck.id,
            "name": deck.name,
            "name_en": deck.name_en,
            "cards": deck.cards,
            "preview": deck.preview,
        }
        for deck in DECKS
    ]


def deck_detail(deck_id: str) -> dict | None:
    deck = BY_ID.get(deck_id)
    if deck is None:
        return None
    cards = []
    for card_id, card in CARDS.items():
        if card_id not in deck.files:
            continue
        cards.append(
            {
                "id": card_id,
                "name": display_name(card),
                "name_en": card.name_en,
                "arcana": card.arcana,
                "suit": card.suit,
            }
        )
    return {
        "id": deck.id,
        "name": deck.name,
        "name_en": deck.name_en,
        "count": len(cards),
        "cards": cards,
    }


def card_file(deck_id: str, card_id: str) -> Path | None:
    deck = BY_ID.get(deck_id)
    if deck is None or card_id not in CARDS:
        return None
    name = deck.files.get(card_id)
    if not name:
        return None
    path = (IMAGE_ROOT / deck.id / "480px" / name).resolve()
    root = (IMAGE_ROOT / deck.id / "480px").resolve()
    if path.parent != root or not path.is_file():
        return None
    return path
