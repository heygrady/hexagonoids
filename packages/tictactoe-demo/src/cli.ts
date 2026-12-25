import { readFileSync } from 'node:fs'
import readline from 'node:readline'

import {
  checkState,
  getInitialBoard,
  minimaxAI,
  neatAI,
  type Player,
} from '@heygrady/tictactoe-game'
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { algorithm, championFile } from './championFile.js'

const xMark = '😻' // '❌'
const oMark = '🌈' // '⭕'

function loadChampion() {
  try {
    const champion = JSON.parse(readFileSync(championFile, 'utf-8'))
    if (champion.genome.config.neat.mutateLinkWeightShare === undefined) {
      throw new Error(
        'It is from an older version, which read its inputs differently.'
      )
    }
    return championExecutor(algorithms[algorithm], champion)
  } catch (error) {
    console.error(
      `Cannot play against ${championFile.pathname}. Train one with 'yarn start'.`,
      error
    )
    process.exit(1)
  }
}

const bestExecutor = loadChampion()

const keyCaps = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣']

function displayBoard(board: number[]) {
  const symbols = { '0': null, '1': xMark, '-1': oMark }
  let boardString = ''
  for (let i = 0; i < 9; i++) {
    const box = board[i]?.toString() as keyof typeof symbols
    boardString += ` ${symbols[box] ?? keyCaps[i]} `
    if ((i + 1) % 3 === 0) {
      boardString += '\n'
      if (i < 8) {
        boardString += '-----------\n'
      }
    } else {
      boardString += '|'
    }
  }
  console.log(boardString)
}

export async function getPlayerMove(board: number[]): Promise<number> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })

  return await new Promise((resolve) => {
    const prompt = `Your move (1-9): `
    rl.question(prompt, (userInput) => {
      rl.close()
      const move = parseInt(userInput, 10) - 1
      if (Number.isNaN(move) || move < 0 || move > 8 || board[move] !== 0) {
        console.log(
          'Invalid move. Please enter a number between 1-9 for an empty square.'
        )
        resolve(getPlayerMove(board))
      } else {
        resolve(move)
      }
    })
  })
}
export const player: Player = -1
const useSimpleAI = false

async function playGameCLI() {
  const playerMark = player === -1 ? oMark : xMark
  const aiMark = player === -1 ? xMark : oMark
  let firstPlayer: Player = 1

  while (true) {
    let board = getInitialBoard()
    let currentPlayer: Player = firstPlayer

    console.log('\n--- New Game ---')
    if (firstPlayer === player) {
      console.log(`You go first as ${playerMark}.`)
    } else {
      console.log(`AI goes first as ${aiMark}.`)
    }
    displayBoard(board)

    while (true) {
      if (currentPlayer === player) {
        const move = await getPlayerMove(board)
        board[move] = currentPlayer
      } else {
        console.log('AI is thinking...')
        const startTime = Date.now()
        if (useSimpleAI) {
          const [newBoard, newMove] = minimaxAI(board, currentPlayer)
          board = newBoard

          const endTime = Date.now()
          console.log(
            `Simle AI chose move ${newMove + 1} in ${endTime - startTime}ms`
          )
        } else {
          const [newBoard, newMove] = neatAI(board, currentPlayer, {
            executor: bestExecutor,
            verbose: true,
          })
          board = newBoard

          const endTime = Date.now()
          console.log(
            `NEAT AI chose move ${newMove + 1} in ${endTime - startTime}ms`
          )
        }
      }

      displayBoard(board)
      const [isWin, isDraw, winner] = checkState(board)
      if (isWin) {
        const winnerName =
          winner === player ? `You (${playerMark})` : `AI (${aiMark})`
        console.log(`${winnerName} wins!`)
        break
      }

      if (isDraw) {
        console.log("It's a draw!")
        break
      }

      currentPlayer = (currentPlayer * -1) as Player
    }

    firstPlayer = (firstPlayer * -1) as Player
  }
}

process.on('SIGINT', () => {
  console.log('\nThanks for playing! Goodbye!')
  process.exit(0)
})

playGameCLI().catch((error) => {
  console.error('An unexpected error occurred:', error)
  process.exit(1)
})
