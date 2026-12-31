'use strict';
// Adapté de Jewelsback (c) 2019 Erick Eduardo Petrucelli, licence MIT : voir LICENSE.txt
const calm = location.hash === '#calme';
const store = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const save = (level, score) => { try { localStorage.setItem('davidoff-bijoux', JSON.stringify({ level, score })); } catch {} };
// Sons créés par le navigateur, réglés par le curseur de DavidOff.
let audio = null;
const tune = notes => ({ play () {
  const volume = Number(store('davidoff-volume', 100)) / 100;
  if (!volume || !window.AudioContext) return;
  audio ||= new AudioContext(); audio.resume();
  notes.forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .09;
    o.frequency.value = f;
    g.gain.setValueAtTime(.25 * volume, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2);
  });
} });
const Sounds = { plop: tune([660, 880]), levelUp: tune([523, 659, 784, 1047]), won: tune([784, 1047]) };
class Jewel extends HTMLElement {
  futureSlot = null
  futurePromotion = false

  constructor (slot, type) {
    super()

    this.type = type
    this.checked = false
    this.x = slot.x
    this.y = slot.y

    this.setAttribute('hidden', '')
    const border = document.createElement('div')
    const shape = document.createElement('div')
    border.className = 'border'
    this.append(border)
    shape.className = 'shape'
    border.append(shape)
    slot.append(this)
  }

  static types = {
    square: 'square',
    heptagon: 'heptagon',
    triangle: 'triangle',
    diamond: 'diamond',
    hexagon: 'hexagon',
    circle: 'circle'
  }

  static specials = {
    smoke: 'smoke',
    fire: 'fire',
    star: 'star',
    rainbow: 'rainbow',
    nebula: 'nebula'
  }

  static superSpecials = [
    'rainbow', 'nebula'
  ]

  static get allTypes () {
    return Object.keys(Jewel.types)
  }

  static get allSpecials () {
    return Object.keys(Jewel.specials)
  }

  get type () {
    return this.getAttribute('type')
  }

  set type (value) {
    this.setAttribute('type', value)
  }

  get x () {
    return +this.getAttribute('x')
  }

  set x (value) {
    this.setAttribute('x', value)
  }

  get y () {
    return +this.getAttribute('y')
  }

  set y (value) {
    this.setAttribute('y', value)
  }

  get matchable () {
    return this.getAttribute('matchable') === '' ? true : false
  }

  set matchable (value) {
    const attr = 'matchable'
    value ? this.setAttribute(attr, '') : this.removeAttribute(attr)
  }

  get promoted () {
    return this.getAttribute('promoted')
  }

  set promoted (value) {
    const attr = 'promoted'
    value ? this.setAttribute(attr, value) : this.removeAttribute(attr)
  }

  get game () {
    return this.board.game
  }

  get board () {
    return this.slot.parentElement
  }

  get slot () {
    return this.parentElement
  }

  get above () {
    return this.parentElement
  }

  get canBePromoted () {
    return this.matchable && !this.promoted
  }

  generateRandomPromotion (specials, jewels) {
    if (specials) {
      const promotions = []
      if (specials.smoke > jewels.filter(j => j.promoted === 'smoke').length)
        promotions.push('smoke')
      if (specials.fire > jewels.filter(j => j.promoted === 'fire').length)
        promotions.push('fire')
      if (specials.star > jewels.filter(j => j.promoted === 'star').length)
        promotions.push('star')
      if (specials.rainbow > jewels.filter(j => j.promoted === 'rainbow').length)
        promotions.push('rainbow')
      if (specials.nebula > jewels.filter(j => j.promoted === 'nebula').length)
        promotions.push('nebula')

      if (promotions.length > 0) {
        const length = Object.values(specials).reduce((a, b) => a + b)
        const chance = length + this.board.level.size * (this.board.level.size / 2)
        const rnd = Math.floor(Math.random() * chance)
        if (rnd < promotions.length) this.promoted = Object.values(promotions)[rnd]
      }
    }
  }

  async move (arriving = true) {
    this.removeAttribute('hidden')
    if (arriving) {
      this.classList.add('arriving')
      await this.game.delay(150)
      this.classList.remove('arriving')
    } else {
      const deltaY = this.slot.getBoundingClientRect().height * (this.y + 1)
      this.style.transform = `translate3d(0, ${-deltaY}px, 0)`
      await this.game.delay()
      this.classList.add('falling')
      this.style.transform = null
      await this.game.delay(150)
      this.classList.remove('falling')
    }
  }
}

customElements.define('jewel-piece', Jewel)

class Slot extends HTMLElement {
  lastClick = null

  constructor (x, y) {
    super()

    this.x = x
    this.y = y

    this.addEventListener('mousedown', this.mousedown)
    this.addEventListener('touchstart', this.mousedown, true)
    this.addEventListener('mouseup', this.mouseup)
    this.addEventListener('touchend', this.mouseup, true)
    this.addEventListener('dragstart', (event) => event.preventDefault())
  }

  connectedCallback () {
    if (this.y === 0) this.classList.add('first-row')
    if (this.y === this.board.level.size - 1) this.classList.add('last-row')
    if (this.x === 0) this.classList.add('first-column')
    if (this.x === this.board.level.size - 1) this.classList.add('last-column')
  }

  get locked () {
    return this.getAttribute('locked') === '' ? true : false
  }

  set locked (value) {
    const attr = 'locked'
    value ? this.setAttribute(attr, '') : this.removeAttribute(attr)
  }

  get selected () {
    return this.getAttribute('selected') === '' ? true : false
  }

  set selected (value) {
    const attr = 'selected'
    value ? this.setAttribute(attr, '') : this.removeAttribute(attr)
    if (this.jewel && !value) this.jewel.matchable = false
  }

  get targetable () {
    return this.getAttribute('targetable') === '' ? true : false
  }

  set targetable (value) {
    const attr = 'targetable'
    value ? this.setAttribute(attr, '') : this.removeAttribute(attr)
  }

  get x () {
    return +this.getAttribute('x')
  }

  set x (value) {
    this.setAttribute('x', value)
  }

  get y () {
    return +this.getAttribute('y')
  }

  set y (value) {
    this.setAttribute('y', value)
  }

  get game () {
    return this.board.game
  }

  get board () {
    return this.parentElement
  }

  get jewel () {
    return this.firstElementChild
  }

  set jewel (value) {
    value.x = this.x
    value.y = this.y
    value.classList.remove('moving')
    value.style.transform = null
    this.append(value)
  }

  mousedown () {
    if (this.board.animating) return

    if (this.locked) return this.board.unselectAll()

    if (this.board.findJewelSelected() === null) {
      this.board.unselectAll()
      this.board.updateTargetables(this)
      this.board.grabbing = true
      this.selected = true
      this.lastClick = Date.now()
    }
  }

  mouseup (event) {
    if (this.board.animating) return
    this.board.grabbing = false

    event.preventDefault()
    event.stopPropagation()

    const target = event.changedTouches && event.changedTouches.length > 0 ?
      document.elementFromPoint(event.changedTouches[0].clientX, event.changedTouches[0].clientY) :
      this

    const slot = target && target.closest('board-slot')
    if (!slot) return this.board.unselectAll()
    if (slot.locked) return slot.board.unselectAll()

    if (slot.targetable) {
      const selected = slot.board.findJewelSelected()
      return slot.board.flipJewels(slot.jewel, selected)
    }

    if (!slot.lastClick || Date.now() - slot.lastClick > 250)
      slot.board.unselectAll()
  }
}

customElements.define('board-slot', Slot)


class MatchChecker {
  constructor (board) {
    this.board = board
  }

  generateUnmatchableShape (x, y, undesired) {
    let shapes = this.board.level.types ? this.board.level.types : Jewel.allTypes
    shapes = shapes.filter(k => k !== undesired)
    const shape = shapes[Math.random() * shapes.length << 0]

    const previous = this.board.findJewelByPosition(x - 1, y)
    const below = this.board.findJewelByPosition(x, y + 1)
    const beforeBelowPrevious = this.board.findJewelByPosition(x - 1, y + 1)

    if (previous && below && beforeBelowPrevious &&
        below.type === shape && previous.type === shape && beforeBelowPrevious.type === shape)
      return this.generateUnmatchableShape(x, y, shape)

    const beforePrevious = this.board.findJewelByPosition(x - 2, y)
    if (previous && beforePrevious &&
        previous.type === shape && beforePrevious.type === shape)
      return this.generateUnmatchableShape(x, y, shape)

    const beforeBelow = this.board.findJewelByPosition(x, y + 2)
    if (below && beforeBelow &&
        below.type === shape && beforeBelow.type === shape)
      return this.generateUnmatchableShape(x, y, shape)

    return shape
  }

  checkMatchables (current, ...neighbours) {
    for (let jewel of neighbours) {
      if (!jewel || current.type !== jewel.type) return []
    }

    return [current, ...neighbours]
  }

  findPossibleMatches (jewel) {
    if (!jewel) return []
    const matches = []
    let alreadyPromoted = false

    matches.push(...this.findMatchesForNebula(jewel, jewel.canBePromoted))
    if (matches.length > 0) alreadyPromoted = true

    matches.push(...this.findMatchesForRainbow(jewel, !alreadyPromoted && jewel.canBePromoted))
    if (matches.length > 0) alreadyPromoted = true

    matches.push(...this.findMatchesForStar(jewel, !alreadyPromoted && jewel.canBePromoted))
    if (matches.length > 0) alreadyPromoted = true

    matches.push(...this.findMatchesForFire(jewel, !alreadyPromoted && jewel.canBePromoted))
    if (matches.length > 0) alreadyPromoted = true

    matches.push(...this.findMatchesForSmoke(jewel, !alreadyPromoted && jewel.canBePromoted))
    if (matches.length > 0) alreadyPromoted = true

    matches.push(...this.findMatchesOfThree(jewel))
    matches.push(...this.findMatchesForSpecials(matches))

    for (let match of matches) match.checked = true
    return matches
  }

  findMatchesForSpecials (matches) {
    let explosions = [...matches]

    if (matches.length > 0 && matches.some(j => j.promoted && !j.futurePromotion)) {
      const jewels = matches.filter(j => j.promoted && !j.futurePromotion)
      for (let jewel of jewels) {
        const { x, y } = jewel

        if (jewel.promoted === Jewel.specials.smoke) {
          /* 💎💎💎
           * 💎🌀💎
           * 💎💎💎 */
          explosions.push(
            this.board.findJewelByPosition(x + 1, y),
            this.board.findJewelByPosition(x - 1, y),
            this.board.findJewelByPosition(x + 1, y + 1),
            this.board.findJewelByPosition(x + 1, y - 1),
            this.board.findJewelByPosition(x - 1, y + 1),
            this.board.findJewelByPosition(x - 1, y - 1),
            this.board.findJewelByPosition(x, y + 1),
            this.board.findJewelByPosition(x, y - 1)
          )
        } else if (jewel.promoted === Jewel.specials.fire) {
          /*      💎
           *   💎💎💎
           * 💎💎🌀💎💎
           *   💎💎💎
           *      💎 */
          explosions.push(
            this.board.findJewelByPosition(x + 1, y),
            this.board.findJewelByPosition(x - 1, y),
            this.board.findJewelByPosition(x + 1, y + 1),
            this.board.findJewelByPosition(x + 1, y - 1),
            this.board.findJewelByPosition(x - 1, y + 1),
            this.board.findJewelByPosition(x - 1, y - 1),
            this.board.findJewelByPosition(x, y + 1),
            this.board.findJewelByPosition(x, y - 1),
            this.board.findJewelByPosition(x + 2, y),
            this.board.findJewelByPosition(x - 2, y),
            this.board.findJewelByPosition(x, y + 2),
            this.board.findJewelByPosition(x, y - 2)
          )
        } else if (jewel.promoted === Jewel.specials.star) {
          /*    💎^
           * <💎🌀💎>
           *    💎⌄ */
          for (let i = 0; i < this.board.level.size; i++)
            explosions.push(this.board.findJewelByPosition(i, y))

          for (let i = 0; i < this.board.level.size; i++)
            explosions.push(this.board.findJewelByPosition(x, i))
        }
      }
    }

    if (explosions.length > 0) explosions = [...new Set(explosions.filter(j => j !== null))]
    return explosions
  }

  findMatchesForNebula (jewel, canPromote) {
    const { x, y } = jewel
    let matches = []

    /* 💎💎💎🌀💎💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x - 2, y),
      this.board.findJewelByPosition(x - 3, y)))

    /* 💎💎🌀💎💎💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x + 3, y),
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x - 2, y)))

    /* 💎
     * 💎
     * 💎
     * 🌀
     * 💎
     * 💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x, y - 3),
      this.board.findJewelByPosition(x, y - 2),
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y + 1),
      this.board.findJewelByPosition(x, y + 2)))

    /* 💎
     * 💎
     * 🌀
     * 💎
     * 💎
     * 💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x, y - 2),
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y + 1),
      this.board.findJewelByPosition(x, y + 2),
      this.board.findJewelByPosition(x, y + 3)))

    return this.promote(canPromote, matches, jewel, Jewel.specials.nebula)
  }

  findMatchesForRainbow (jewel, canPromote) {
    const { x, y } = jewel
    let matches = []

    /* 💎💎🌀💎💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x - 2, y)))

    /* 💎
     * 💎
     * 🌀
     * 💎
     * 💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x, y - 2),
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y + 1),
      this.board.findJewelByPosition(x, y + 2)))

    return this.promote(canPromote, matches, jewel, Jewel.specials.rainbow)
  }

  findMatchesForStar (jewel, canPromote) {
    const { x, y } = jewel
    let matches = []

    /* 💎
     * 🌀💎💎
     * 💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x, y + 1)))

    /*      💎
     * 💎💎🌀
     *      💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x - 2, y),
      this.board.findJewelByPosition(x, y + 1)))

    /*   💎
     *   💎
     * 💎🌀💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y - 2)))

    /* 💎🌀💎
     *   💎
     *   💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x, y + 1),
      this.board.findJewelByPosition(x, y + 2)))

    /* 💎💎🌀
     *     💎
     *     💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x - 2, y),
      this.board.findJewelByPosition(x, y + 1),
      this.board.findJewelByPosition(x, y + 2)))

    /* 🌀💎💎
     * 💎
     * 💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x, y + 1),
      this.board.findJewelByPosition(x, y + 2)))

    /*      💎
     *      💎
     * 💎💎🌀 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x - 2, y),
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y - 2)))

    /* 💎
     * 💎
     * 🌀💎💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y - 2)))

    /*   💎
     * 💎🌀💎
     *   💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y + 1)))

    return this.promote(canPromote, matches, jewel, Jewel.specials.star)
  }

  findMatchesForFire (jewel, canPromote) {
    const { x, y } = jewel
    let matches = []

    /* 💎🌀💎💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x + 2, y)))

    /* 💎💎🌀💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 2, y),
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x + 1, y)))

    /* 💎
     * 💎
     * 🌀
     * 💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x, y - 2),
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y + 1)))

    /* 💎
     * 🌀
     * 💎
     * 💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y + 1),
      this.board.findJewelByPosition(x, y + 2)))

    return this.promote(canPromote, matches, jewel, Jewel.specials.fire)
  }

  findMatchesForSmoke (jewel, canPromote) {
    const { x, y } = jewel
    let matches = []

    /* 💎🌀
     * 💎💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x - 1, y + 1),
      this.board.findJewelByPosition(x, y + 1)))

    /* 🌀💎
     * 💎💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x + 1, y + 1),
      this.board.findJewelByPosition(x, y + 1)))

    /* 💎💎
     * 💎🌀 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y - 1),
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x, y - 1)))

    /* 💎💎
     * 🌀💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x + 1, y - 1),
      this.board.findJewelByPosition(x + 1, y),
      this.board.findJewelByPosition(x, y - 1)))

    return this.promote(canPromote, matches, jewel, Jewel.specials.smoke)
  }

  findMatchesOfThree (jewel) {
    const { x, y } = jewel
    let matches = []

    /* 💎🌀💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x - 1, y),
      this.board.findJewelByPosition(x + 1, y)))

    /* 💎
     * 🌀
     * 💎 */
    matches.push(...this.checkMatchables(jewel,
      this.board.findJewelByPosition(x, y - 1),
      this.board.findJewelByPosition(x, y + 1)))

    return matches.filter(m => m !== null)
  }

  promote (canPromote, matches, jewel, special) {
    matches = matches.filter(m => m !== null)
    if (canPromote && matches.length > 0) {
      jewel.futurePromotion = true
      jewel.promoted = special
    }
    return matches
  }
}


class MoveChecker {
  constructor (board) {
    this.board = board
  }

  findPossibleMoves (jewel) {
    if (!jewel) return []
    return [
      ...this.findDirectMoves(jewel),
      ...this.findIndirectMoves(jewel)
    ]
  }

  findDirectMoves (jewel) {
    if (!jewel) return []
    return [
      ...this.findPossibleMovesTop(jewel),
      ...this.findPossibleMovesRight(jewel),
      ...this.findPossibleMovesBottom(jewel),
      ...this.findPossibleMovesLeft(jewel)
    ]
  }

  findIndirectMoves (jewel) {
    if (!jewel) return []

    const moves = [],
      { x, y } = jewel,
      top = this.board.findJewelByPosition(x, y - 1),
      right = this.board.findJewelByPosition(x + 1, y),
      bottom = this.board.findJewelByPosition(x, y + 1),
      left = this.board.findJewelByPosition(x - 1, y)

    if (top) moves.push(...this.findPossibleMovesBottom(top, true))
    if (right) moves.push(...this.findPossibleMovesLeft(right, true))
    if (bottom) moves.push(...this.findPossibleMovesTop(bottom, true))
    if (left) moves.push(...this.findPossibleMovesRight(left, true))

    return moves
  }

  checkMatchable (selected, target, reverse, ...neighbours) {
    if (selected.type === target.type) return null

    for (let jewel of neighbours) {
      if (!jewel || (selected.type !== jewel.type &&
        selected.promoted !== Jewel.specials.nebula &&
        selected.promoted !== Jewel.specials.rainbow &&
        target.promoted !== Jewel.specials.nebula &&
        target.promoted !== Jewel.specials.rainbow)) return null
    }

    return reverse ? selected : target
  }

  findPossibleMovesTop (jewel, reverse = false) {
    let moves = []
    const { x, y } = jewel,
      target = this.board.findJewelByPosition(x, y - 1) // 🌀
    if (!target || target.locked) return []

    if (!reverse && target && (Jewel.superSpecials.includes(jewel.promoted) ||
      Jewel.superSpecials.includes(target.promoted))) moves.push(target)

    /* 🌀💎💎
     * 💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 1, y - 1),
      this.board.findJewelByPosition(x + 2, y - 1)))

    /* 💎💎🌀
     *      💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y - 1),
      this.board.findJewelByPosition(x - 2, y - 1)))

    /* 💎🌀💎
     *   💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y - 1),
      this.board.findJewelByPosition(x + 1, y - 1)))

    /* 💎
     * 💎
     * 🌀
     * 💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x, y - 2),
      this.board.findJewelByPosition(x, y - 3)))

    /* 💎💎
     * 💎🌀
     *   💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y - 1),
      this.board.findJewelByPosition(x - 1, y - 2),
      this.board.findJewelByPosition(x, y - 2)))

    /* 💎💎
     * 🌀💎
     * 💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 1, y - 1),
      this.board.findJewelByPosition(x + 1, y - 2),
      this.board.findJewelByPosition(x, y - 2)))

    moves = [...new Set(moves.filter(m => m !== null))]
    if (moves.length > 0) jewel.matchable = true
    return moves
  }

  findPossibleMovesRight (jewel, reverse = false) {
    let moves = []
    const { x, y } = jewel,
      target = this.board.findJewelByPosition(x + 1, y) // 🌀
    if (!target || target.locked) return []

    if (!reverse && target && (Jewel.superSpecials.includes(jewel.promoted) ||
      Jewel.superSpecials.includes(target.promoted))) moves.push(target)

    /* 💎🌀💎💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x + 3, y)))

    /* 💎🌀
     *   💎
     *   💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 1, y + 1),
      this.board.findJewelByPosition(x + 1, y + 2)))

    /*   💎
     *   💎
     * 💎🌀 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 1, y - 1),
      this.board.findJewelByPosition(x + 1, y - 2)))

    /*   💎
     * 💎🌀
     *   💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 1, y - 1),
      this.board.findJewelByPosition(x + 1, y + 1)))

    /*   💎💎
     * 💎🌀💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x + 1, y - 1),
      this.board.findJewelByPosition(x + 2, y - 1)))

    /* 💎🌀💎
     *   💎💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 2, y),
      this.board.findJewelByPosition(x + 1, y + 1),
      this.board.findJewelByPosition(x + 2, y + 1)))

    moves = [...new Set(moves.filter(m => m !== null))]
    if (moves.length > 0) jewel.matchable = true
    return moves
  }

  findPossibleMovesBottom (jewel, reverse = false) {
    let moves = []
    const { x, y } = jewel,
      target = this.board.findJewelByPosition(x, y + 1) // 🌀
    if (!target || target.locked) return []

    if (!reverse && target && (Jewel.superSpecials.includes(jewel.promoted) ||
      Jewel.superSpecials.includes(target.promoted))) moves.push(target)

    /* 💎
     * 🌀💎💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 1, y + 1),
      this.board.findJewelByPosition(x + 2, y + 1)))

    /*      💎
     * 💎💎🌀 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y + 1),
      this.board.findJewelByPosition(x - 2, y + 1)))

    /*   💎
     * 💎🌀💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y + 1),
      this.board.findJewelByPosition(x + 1, y + 1)))

    /* 💎
     * 🌀
     * 💎
     * 💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x, y + 2),
      this.board.findJewelByPosition(x, y + 3)))

    /*   💎
     * 💎🌀
     * 💎💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y + 1),
      this.board.findJewelByPosition(x - 1, y + 2),
      this.board.findJewelByPosition(x, y + 2)))

    /* 💎
     * 🌀💎
     * 💎💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x + 1, y + 1),
      this.board.findJewelByPosition(x + 1, y + 2),
      this.board.findJewelByPosition(x, y + 2)))

    moves = [...new Set(moves.filter(m => m !== null))]
    if (moves.length > 0) jewel.matchable = true
    return moves
  }

  findPossibleMovesLeft (jewel, reverse = false) {
    let moves = []
    const { x, y } = jewel,
      target = this.board.findJewelByPosition(x - 1, y) // 🌀
    if (!target || target.locked) return []

    if (!reverse && target && (Jewel.superSpecials.includes(jewel.promoted) ||
      Jewel.superSpecials.includes(target.promoted))) moves.push(target)

    /* 💎💎🌀💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 2, y),
      this.board.findJewelByPosition(x - 3, y)))

    /* 🌀💎
     * 💎
     * 💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y + 1),
      this.board.findJewelByPosition(x - 1, y + 2)))

    /* 💎
     * 💎
     * 🌀💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y - 1),
      this.board.findJewelByPosition(x - 1, y - 2)))

    /* 💎
     * 🌀💎
     * 💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 1, y - 1),
      this.board.findJewelByPosition(x - 1, y + 1)))

    /* 💎💎
     * 💎🌀💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 2, y),
      this.board.findJewelByPosition(x - 1, y - 1),
      this.board.findJewelByPosition(x - 2, y - 1)))

    /* 💎🌀💎
     * 💎💎 */
    moves.push(this.checkMatchable(jewel, target, reverse,
      this.board.findJewelByPosition(x - 2, y),
      this.board.findJewelByPosition(x - 1, y + 1),
      this.board.findJewelByPosition(x - 2, y + 1)))

    moves = [...new Set(moves.filter(m => m !== null))]
    if (moves.length > 0) jewel.matchable = true
    return moves
  }
}


class Board extends HTMLElement {
  slots = []
  level = null
  height = null
  scoreMultiplier = 0
  static startingLevel = 0

  constructor (game) {
    super()

    this.game = game
    this.matchChecker = new MatchChecker(this)
    this.moveChecker = new MoveChecker(this)

    document.addEventListener('click', (event) => {
      const outside = [document.documentElement, document.body]
      if (!event.target || outside.includes(event.target)) {
        event.stopPropagation()
        this.unselectAll()
      }
    })
  }

  connectedCallback () {
    this.height = this.offsetHeight
  }

  get grabbing () {
    return this.getAttribute('grabbing') === '' ? true : false
  }

  set grabbing (value) {
    const attr = 'grabbing'
    value ? this.setAttribute(attr, '') : this.removeAttribute(attr)
  }

  get animating () {
    return this.getAttribute('animating') === '' ? true : false
  }

  set animating (value) {
    const attr = 'animating'
    value ? this.setAttribute(attr, '') : this.removeAttribute(attr)
  }

  get jewels () {
    return this.occupiedSlots.map(s => s.firstChild)
  }

  get unlockedSlots () {
    return this.slots.filter(s => !s.locked)
  }

  get occupiedSlots () {
    return this.unlockedSlots.filter(s => s.jewel && !s.jewel.hasAttribute('hidden'))
  }

  get emptySlots () {
    return this.unlockedSlots.filter(s => !s.jewel ||
      s.jewel.hasAttribute('hidden') || s.jewel.classList.contains('moving'))
  }

  get emptySlotsGroupedByRow () {
    const empties = this.emptySlots.sort((a, b) => b.y - a.y || a.x - b.x)

    const groups = new Map()
    empties.forEach(slot => {
      const group = groups.get(slot.y)
      if (group) group.push(slot)
      else groups.set(slot.y, [slot])
    })

    return groups
  }

  findSlotByPosition(x, y) {
    return this.querySelector(`board-slot[x="${x}"][y="${y}"]`)
  }

  findUnlockedSlotBelow(jewel) {
    return this.unlockedSlots
      .filter(slot => slot.x === jewel.x && slot.y > jewel.y)
      .sort((a, b) => a.y - b.y).shift()
  }

  findJewelByPosition(x, y) {
    return this.querySelector(`jewel-piece[x="${x}"][y="${y}"]`)
  }

  findJewelSelected() {
    return this.querySelector(`board-slot[selected] > jewel-piece`)
  }

  findJewelsByType(type) {
    return this.querySelectorAll(`jewel-piece[type="${type}"]`)
  }

  findJewelsBySpecial(special) {
    return this.querySelectorAll(`jewel-piece[promoted="${special}"]`)
  }

  findJewelsPromoted() {
    return Array.from(this.querySelectorAll(`jewel-piece[promoted]`))
  }

  async unselectAll () {
    for (let slot of this.unlockedSlots) {
      slot.targetable = false
      slot.selected = false
    }
  }

  updateTargetables (slot) {
    const jewels = this.moveChecker.findPossibleMoves(slot.jewel)
    for (let jewel of jewels) jewel.slot.targetable = true
  }

  async startLevel (level = Board.startingLevel) {
    if (level >= this.game.levels.length) {
      Sounds.won.play()
      this.game.message = 'Bravo, vous avez tout réussi !'
      await this.game.delay(3000)
      this.game.score = 0
      level = Board.startingLevel = 0
    }
    if (!calm) save(level, this.game.score)

    this.animating = true
    this.level = this.game.levels.filter(l => l.index === level).shift()
    this.slots.forEach(slot => slot.remove())
    this.slots = []
    this.scoreMultiplier = 0

    if (this.level.index === Board.startingLevel) {
      this.style.opacity = 0
      await this.game.delay(500)
    }

    this.style.gridTemplateColumns =
      this.style.gridTemplateRows = `repeat(${this.level.size}, 1fr)`

    for (let y = 0; y < this.level.size; y++) {
      for (let x = 0; x < this.level.size; x++) {
        const slot = new Slot(x, y)
        slot.locked = this.level.locks &&
          this.level.locks.some(l => l.x === x && l.y === y)
        this.append(slot)
        this.slots.push(slot)
      }
    }

    if (this.level.name) {
      Sounds.won.play()
      this.game.message = this.level.name
      await this.game.delay(2200)
      if (this.level.description) {
        this.game.message = this.level.description
        const time = this.level.description.split(' ').length * 250
        await this.game.delay(time)
      }
    } else {
      this.game.message = `Niveau ${this.level.index}`
      await this.game.delay(1500)
    }

    this.style.opacity = 1
    await this.game.delay(300)
    await this.fillEmptySlots()

    if (this.level.index === Board.startingLevel) {
      this.game.message = 'C’est parti !'
      await this.game.delay(600)
    }

    delete this.level.specials
    this.game.message = ''
    this.animating = false

    if (!await this.hasPossibleMovesRemaining()) await this.reshuffle()
  }

  async reshuffle () {
    this.animating = true
    this.game.message = 'Nouveaux bijoux !'
    await this.game.delay(1200)
    this.game.message = ''
    for (let i = 0; i < 20; i++) {
      this.jewels.forEach(j => j.remove())
      await this.fillEmptySlots()
      if (await this.hasPossibleMovesRemaining()) break
    }
    this.animating = false
  }

  async fillEmptySlots (arriving = true) {
    const rows = this.emptySlotsGroupedByRow
    for (let row of rows.keys()) {
      for (let slot of rows.get(row)) {
        if (slot.jewel) slot.jewel.remove()

        let shape = null
        try {
          shape = this.matchChecker.generateUnmatchableShape(slot.x, slot.y)
        } catch {
          const shapes = Jewel.allTypes
          shape = shapes[Math.random() * shapes.length << 0]
        }

        const jewel = new Jewel(slot, shape)
        jewel.generateRandomPromotion(this.level.specials, this.findJewelsPromoted())
        jewel.move(arriving)
      }
      await this.game.delay(arriving ? 200 : 100)
    }
  }

  async flipJewels (current, destination) {
    if (!current || !destination) return

    this.animating = true
    this.scoreMultiplier = 0

    current.classList.add('flipping')
    destination.classList.add('flipping')
    const currentRect = current.getBoundingClientRect()
    const destinationRect = destination.getBoundingClientRect()

    if (current.x > destination.x) {
      current.style.transform = `translate3d(${-currentRect.width}px, 0, 0)`
      destination.style.transform = `translate3d(${destinationRect.width}px, 0, 0)`
    } else if (current.x < destination.x) {
      current.style.transform = `translate3d(${currentRect.width}px, 0, 0)`
      destination.style.transform = `translate3d(${-destinationRect.width}px, 0, 0)`
    } else if (current.y > destination.y) {
      current.style.transform = `translate3d(0, ${-currentRect.height}px, 0)`
      destination.style.transform = `translate3d(0, ${destinationRect.height}px, 0)`
    } else {
      current.style.transform = `translate3d(0, ${currentRect.height}px, 0)`
      destination.style.transform = `translate3d(0, ${-destinationRect.height}px, 0)`
    }

    await this.game.delay(150)
    current.classList.remove('flipping')
    destination.classList.remove('flipping')

    const slot1 = this.findSlotByPosition(destination.x, destination.y)
    const slot2 = this.findSlotByPosition(current.x, current.y)
    slot1.jewel = current
    slot2.jewel = destination

    if (current.promoted === Jewel.specials.nebula &&
      destination.promoted === Jewel.specials.nebula) {
      await this.explodeAll()
    } else if (current.promoted === Jewel.specials.rainbow &&
      destination.promoted === Jewel.specials.rainbow)
      await this.explodeAll()
    else if (current.promoted === Jewel.specials.nebula)
      await this.explodeNebula(current, destination)
    else if (destination.promoted === Jewel.specials.nebula)
      await this.explodeNebula(destination, current)
    else if (current.promoted === Jewel.specials.rainbow)
      await this.explodeRainbow(current, destination)
    else if (destination.promoted === Jewel.specials.rainbow)
      await this.explodeRainbow(destination, current)
    else
      await this.explodeMatches()

    await this.unselectAll()

    if (await this.isLevelCompleted()) {
      setTimeout(() => this.startLevel(this.level.index + 1), 150)
      return true
    } else if (await this.hasPossibleMovesRemaining()) {
      this.animating = false
      return true
    } else {
      await this.reshuffle()
      return true
    }
  }

  async explodeAll(refill = true) {
    await this.finishExplosion(this.jewels, refill)
  }

  async explodeNebula(nebula, neighbor) {
    const promotions = []
    const jewels = [nebula]

    jewels.push(...this.findJewelsByType(neighbor.type))
    jewels.forEach(j => {
      if (j.promoted && !j.futurePromotion) jewels.push(j)
      else promotions.push(j)
    })

    if (promotions.length > 0) {
      this.scoreMultiplier++

      promotions.forEach(j => {
        this.game.score += this.scoreMultiplier
        j.slot.classList.add('exploding')
        j.classList.add('exploding')
      })

      await this.game.delay(350)

      promotions.forEach(j => {
        j.classList.remove('exploding')
        j.promoted = Jewel.specials.rainbow
        j.futurePromotion = true
      })
    }

    await this.finishExplosion(jewels)
  }

  async explodeRainbow(rainbow, neighbor) {
    const jewels = [rainbow]
    jewels.push(...this.findJewelsByType(neighbor.type))
    await this.finishExplosion(jewels)
  }

  async explodeMatches () {
    const jewels = []
    for (let y = this.level.size - 1; y > -1; y--) {
      for (let x = 0; x < this.level.size; x++) {
        const jewel = this.findJewelByPosition(x, y)
        if (!jewel) continue
        jewels.push(...this.matchChecker.findPossibleMatches(jewel))
      }
    }

    await this.finishExplosion(jewels)
  }

  async finishExplosion (jewels, refill = true) {
    if (jewels.length === 0) return

    Sounds.plop.play()
    this.animating = true
    this.scoreMultiplier++

    let explosions = [...new Set(jewels.filter(j => j !== null))]
    if (refill) explosions = explosions.filter(j => !j.futurePromotion)

    explosions.forEach(j => {
      this.game.score += this.scoreMultiplier
      j.slot.classList.add('exploding')
      j.classList.add('exploding')
    })

    await this.game.delay(350)

    explosions.forEach(j => {
      j.setAttribute('hidden', '')
      j.classList.remove('exploding')
    })

    if (refill) {
      await this.moveRows()
      await this.fillEmptySlots(false)
      await this.explodeMatches()
      jewels.filter(j => j.futurePromotion).forEach(j => j.futurePromotion = false)
    }

    this.animating = false
  }

  async moveRows () {
    const alreadyChecked = []
    for (let y = this.level.size - 1; y > -1; y--) {
      let somethingMoved = false
      const row = this.emptySlots.filter(slot => slot.y === y)

      for (let empty of row) {
        const previous = this.occupiedSlots
          .filter(slot => alreadyChecked.indexOf(slot) === -1)
          .filter(slot => slot.x === empty.x && slot.y < empty.y)
          .sort((a, b) => b.y - a.y).shift()

        alreadyChecked.push(previous)
        if (!previous || !previous.jewel) continue

        somethingMoved = true
        empty.classList.remove('exploding')
        previous.jewel.futureSlot = empty
        previous.jewel.classList.add('moving')
        const deltaY = previous.getBoundingClientRect().height * (empty.y - previous.y)
        previous.jewel.style.transform = `translate3d(0, ${deltaY}px, 0)`
      }

      if (somethingMoved) {
        await this.game.delay(100)

        const moving = this.jewels
        .filter(j => j.classList.contains('moving'))
        .sort((a, b) => b.y - a.y)

        for (let jewel of moving) {
          const currentSlot = jewel.slot
          const destinationSlot = jewel.futureSlot
          const destinationJewel = destinationSlot.jewel
          currentSlot.jewel = destinationJewel
          destinationSlot.jewel = jewel
          delete jewel.futureSlot
        }
      }
    }
  }

  async isLevelCompleted () {
    if (this.game.score >= this.level.milestone) {
      if (this.level.index !== this.game.levels.length - 1) {
        Sounds.levelUp.play()
        this.game.message = 'Niveau réussi !'
        this.scoreMultiplier = -1
        await this.explodeAll(false)
        await this.game.delay(1500)
      }
      return true
    }

    return false
  }

  async hasPossibleMovesRemaining () {
    const moves = []
    for (let y = this.level.size - 1; y > -1; y--) {
      for (let x = 0; x < this.level.size; x++) {
        const jewel = this.findJewelByPosition(x, y)
        if (!jewel) continue
        moves.push(...this.moveChecker.findPossibleMoves(jewel))
      }
    }

    return moves.length > 0
  }
}

customElements.define('game-board', Board)


class Game {
  static locks = [
    [ { x: 2, y: 2 }, { x: 4, y: 4 } ],
    [ { x: 2, y: 2 }, { x: 6, y: 6 } ],
    [ { x: 2, y: 2 }, { x: 3, y: 3 }, { x: 5, y: 5 }, { x: 6, y: 6 } ],
    [ { x: 2, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 2 }, { x: 3, y: 3 },
      { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 6 } ],
    [ { x: 2, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 4, y: 4 },
      { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 6 } ],
    [ { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 1 }, { x: 2, y: 2 },
      { x: 1, y: 6 }, { x: 1, y: 7 }, { x: 2, y: 6 }, { x: 2, y: 7 }, { x: 4, y: 4 },
      { x: 6, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 2 }, { x: 7, y: 2 },
      { x: 6, y: 6 }, { x: 6, y: 7 }, { x: 7, y: 6 }, { x: 7, y: 7 } ]
  ]

  levels = [
    {
      index: 0,
      name: 'Entraînement',
      description: 'Alignez 3 bijoux pareils.',
      size: 3,
      milestone: 10,
      types: Jewel.allTypes.slice(0, 2)
    },

    {
      index: 1,
      size: 5,
      milestone: 300,
      types: Jewel.allTypes.slice(0, 3),
      locks: [ { x: 2, y: 2 } ]
    },

    {
      index: 2,
      size: 7,
      milestone: 600,
      types: Jewel.allTypes.slice(0, 3),
      locks: Game.locks[0]
    },

    {
      index: 3,
      size: 7,
      milestone: 1200,
      specials: { smoke: 0, fire: 1, star: 1, rainbow: 0, nebula: 0 },
      types: Jewel.allTypes.slice(0, 4)
    },

    {
      index: 4,
      size: 7,
      milestone: 1800,
      types: Jewel.allTypes.slice(0, 4),
      locks: Game.locks[0]
    },

    {
      index: 5,
      size: 9,
      milestone: 2500,
      types: Jewel.allTypes.slice(0, 5)
    },

    {
      index: 6,
      size: 9,
      milestone: 3500,
      types: Jewel.allTypes,
      specials: { smoke: 0, fire: 0, star: 0, rainbow: 1, nebula: 0 }
    },

    {
      index: 7,
      size: 9,
      milestone: 5000,
      types: Jewel.allTypes,
      specials: { smoke: 1, fire: 2, star: 2, rainbow: 0, nebula: 0 },
      locks: Game.locks[1]
    },

    {
      index: 8,
      size: 9,
      milestone: 6000,
      types: Jewel.allTypes,
      specials: { smoke: 0, fire: 1, star: 1, rainbow: 0, nebula: 0 },
      locks: Game.locks[1]
    },

    {
      index: 9,
      size: 9,
      milestone: 7000,
      types: Jewel.allTypes,
      specials: { smoke: 0, fire: 1, star: 0, rainbow: 0, nebula: 0 },
      locks: Game.locks[2]
    },

    {
      index: 10,
      size: 9,
      milestone: 9000,
      types: Jewel.allTypes,
      specials: { smoke: 0, fire: 0, star: 0, rainbow: 0, nebula: 1 },
      locks: Game.locks[2]
    },

    {
      index: 11,
      size: 9,
      milestone: 10000,
      types: Jewel.allTypes,
      locks: Game.locks[3]
    },

    {
      index: 12,
      size: 9,
      milestone: 11500,
      types: Jewel.allTypes,
      locks: Game.locks[4]
    },

    {
      index: 13,
      size: 9,
      milestone: 13000,
      types: Jewel.allTypes,
      locks: Game.locks[5]
    }
  ]

  _score = 0
  _message = null

  constructor () {
    this.board = new Board(this)
    document.querySelector('main').append(this.board)
  }

  start () {
    if (this.board) this.board.startLevel()
  }

  delay (value = 0, ...args) {
    if (!value) return new Promise(r => requestAnimationFrame(r))
    else return new Promise(r => setTimeout(r, value, ...args))
  }

  get score () {
    return this._score
  }

  set score (value) {
    this._score = value
    const element = document.getElementById('score')
    element.textContent = '⭐ ' + value
    element.setAttribute('data-text', value)
  }

  get message () {
    return this._message
  }

  set message (value) {
    this._message = value
    const container = document.getElementById('message')
    const element = container.querySelector('span')
    if (value) {
      element.textContent = value
      element.setAttribute('data-text', value)
      container.style.transitionDuration = '1s'
      container.style.opacity = 1
      container.style.visibility = 'visible'
      container.style.pointerEvents = 'all'
    } else {
      element.textContent = ''
      element.setAttribute('data-text', '')
      container.style.transitionDuration = '1.5s'
      container.style.opacity = 0
      container.style.pointerEvents = 'none'
      this.delay(1000).then(() => container.style.visibility = 'hidden')
    }
  }
}

const game = new Game();
if (calm) {
  game.levels = [{ index: 0, name: 'Bijoux calmes', size: 6, milestone: Infinity,
    types: Jewel.allTypes.slice(0, 4), specials: { smoke: 0, fire: 1, star: 1, rainbow: 0, nebula: 0 } }];
} else {
  let saved = {};
  try { saved = JSON.parse(store('davidoff-bijoux', '{}')); } catch {}
  Board.startingLevel = saved.level || 0;
  game.score = saved.score || 0;
  document.getElementById('restart').hidden = false;
}
document.getElementById('restart').onclick = () => { save(0, 0); location.reload(); };
game.start();
