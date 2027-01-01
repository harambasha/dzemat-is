'use client';
import { Ikona } from './ikone';
import { List } from './osnova';
import { Podijeli } from './podijeli';
export function DijeliList({ url, excel, naslov = 'Spisak članova', oznaka = 'PDF i Excel' }: { url: string; excel?: string; naslov?: string; oznaka?: string }) { return <List dugme={<><Ikona n="podijeli" v={19} />{oznaka}</>} naslov={naslov} klasa="dugme malo">{() => <Podijeli url={url} excel={excel} tekst={naslov} imena />}</List>; }
