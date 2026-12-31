import {test} from './helpers'
import {filterLogged} from './filter-logged-cases'
for(const scheme of ['light','dark'] as const) {
  test(`filter by recorded time independently of estimates (${scheme})`, async({board})=>{
    await board.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'})
    await filterLogged(board,false)
  })
}
