/*
p8io
General multiplayer library
Clients send inputs to host
Host updates state and sends to clients.

6 input buttons
B: 0..5: left right up down button_o button_x
PL: player index 0..7
0x5f4c contains the button states for player 0 - just use that

Also need a way to reliably id each player. Trystero gives a peerId. But I think
the host needs to tell each client a player id for them to use.

Maybe just give each player a pin for their input and sync everything for 
simplicity.
Yes, the host needs a pin for each client's input. All other pins are free for
syncing game state. Functions to translate from state to pins and back.

It works! But clearly needs to be less mental. Don't send 60 messages a second!
*/

const params = new URL(document.location.toString()).searchParams;
const isHost = params.has("host");
const isClient = !params.has("host");
console.log(isHost);

import { joinRoom } from "https://esm.run/trystero";

// const players = [];
let players = {};
let playerCount = 1;
let playerId; // The pin this player should use.

var gpio = getP8Gpio();

const room = joinRoom({ appId: "p8io" }, "roomid");

room.onPeerJoin = (peerId) => {
  if (isHost) {
    // players.push(peerId);
    players[peerId] = playerCount++;
    console.log("players", players);

    // Send the players their ID/pin for input.
    // I think not needed.
    //updatePlayers.send(players);
  }
};

room.onPeerLeave = (peerId) => {
  delete players[peerId];
  console.log("players", players);

  //   const index = players.indexOf(peerId);
  //   if (index > -1) {
  //     players.splice(index, 1);
  //   }
  //   console.log("players", players);
};

// const updatePlayers = room.makeAction("update-players");

// updatePlayers.onMessage = (updatedPlayers) => {
//   // Clients get a copy of the player object
//   // so they can know their own ID/pin.
//   if (isClient) {
//     console.log("updatedPlayers", updatedPlayers);
//     playerId = updatedPlayers[room.peerId];
//     console.log("playerId", playerId);
//   }
// };

const inputAction = room.makeAction("input");

inputAction.onMessage = (data, { peerId }) => {
  // Each player has a pin for their input.
  //   const playerIndex = players.indexOf(peerId) + 1;
  //   console.log("input", playerIndex, data);
  //   gpio[playerIndex] = data;
  // Host collects other players' inputs.
  if (isHost) {
    gpio[players[peerId]] = data;
  }
};

const stateAction = room.makeAction("state");

stateAction.onMessage = (data, { peerId }) => {
  if (isClient) {
    // console.log("received state", peerId, data);
    // Data should be a list of no more than 120 bytes.
    // gpio.splice(8, data.length, ...data);
    for (i = 0; i < data.length; i++) {
      gpio[i + 8] = data[i];
    }
  }
};

if (isHost) {
  // Signal to the host that they're hosting.
  gpio[0] = 255;
}

var unsubscribe = gpio.subscribe(function (indices) {
  // Called each frame that a pin has altered its value.
  //   console.log(
  //     "New values at indices " +
  //       indices.join(", ") +
  //       ": " +
  //       indices
  //         .map(function (i) {
  //           return gpio[i];
  //         })
  //         .join(", "),
  //   );

  // First pin is local player button state.
  // Next several are reserved for the server to receive input.
  if (isClient) {
    if (indices.includes(0)) {
      //   console.log("sending input", gpio[0]);
      inputAction.send(gpio[0]);
    }
  }

  if (isHost) {
    const state = gpio.slice(8);
    // console.log("sending state", state);
    stateAction.send(state);
  }
});
