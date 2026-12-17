// GitHub Pages non conosce le rotte di React Router: per un link diretto
// (es. /MirageProject/eventi/...) serve 404.html. Lo facciamo uguale a index.html
// così l'app si carica e mostra la pagina giusta.
import { copyFile, writeFile } from 'node:fs/promises'

await copyFile('docs/index.html', 'docs/404.html')
// niente elaborazione Jekyll: pubblica i file così come sono
await writeFile('docs/.nojekyll', '')
console.log('docs/404.html e docs/.nojekyll pronti')
