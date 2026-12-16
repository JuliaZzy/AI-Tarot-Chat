import secrets


def riffle(deck: list, rng: secrets.SystemRandom) -> list:
    cut = rng.randint(1, len(deck) - 1)
    left, right = deck[:cut], deck[cut:]
    result = []
    while left or right:
        take_left = bool(left) and (not right or rng.randrange(len(left) + len(right)) < len(left))
        pile = left if take_left else right
        result.append(pile.pop(0))
    return result


def overhand(deck: list, rng: secrets.SystemRandom) -> list:
    remaining = deck[:]
    result = []
    while remaining:
        size = rng.randint(1, min(10, len(remaining)))
        result = remaining[:size] + result
        remaining = remaining[size:]
    return result


def flip_packet(deck: list, rng: secrets.SystemRandom) -> list:
    start = rng.randrange(len(deck))
    end = rng.randrange(start + 1, len(deck) + 1)
    for card in deck[start:end]:
        card["orientation"] = "reversed" if card["orientation"] == "upright" else "upright"
    return deck


def shuffle_deck(deck: list, rng: secrets.SystemRandom | None = None) -> list:
    rng = rng or secrets.SystemRandom()
    first = rng.choice([riffle, overhand])
    second = overhand if first is riffle else riffle
    for operation in (first, second):
        deck = operation(deck, rng)
        deck = flip_packet(deck, rng)
    return riffle(deck, rng)


def cut_deck(deck: list, position: int) -> list:
    if position < 1 or position >= len(deck):
        raise ValueError("切牌位置不在牌叠范围内")
    return deck[position:] + deck[:position]
