export const PIECE_THEMES={classic:'Classic (Cburnett)',chessnut:'Chessnut'};
export const PIECE_CODES=["wP","wN","wB","wR","wQ","wK","bP","bN","bB","bR","bQ","bK"];
export const pieceTheme=(theme)=>Object.hasOwn(PIECE_THEMES,theme)?theme:'classic';
export function pieceUrl(code,theme='classic'){return import.meta.env.BASE_URL+'pieces/'+pieceTheme(theme)+'/'+code+'.svg';}
export function pieceCredit(theme){return pieceTheme(theme)==='chessnut'?'Pieces: Alexis Luengas • Apache-2.0':'Pieces: Colin M.L. Burnett • GPL-2.0+';}
export async function loadPieceImages(theme){return Object.fromEntries(await Promise.all(PIECE_CODES.map(async code=>{const img=new Image();img.src=pieceUrl(code,theme);await img.decode();return [code.toLowerCase(),img];})));}
