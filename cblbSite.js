const https = require('https');
const fs = require('fs');

const utils = require('./utils.js');

const baseUrl = 'https://www.powerlifting-ipf.com.br/paginas/resultados.php';
const htmlFolder = './temp';

const usePost = true;

function isValidResultsPage(html) {
  return html.includes('Categoria ');
}

async function getHtml(url) {
  return new Promise(async function (resolve, reject) {
    let html = '';
    //console.log('trying to get ' + url);

    try {
      https
        .get(url, function (res) {
          if (res.statusCode == 200) {
            res.setEncoding('utf8');
            res.on('data', function (data) {
              html += data;
            });
            res.on('close', function () {
              if (!html) {
                html = '';
              }
              resolve(html);
              return;
            });
          } else {
            resolve('')
            return;
          }
        })
        .on('error', function (err) {
          resolve('');
          return;
        });
    } catch (e) {
      resolve('');
      return;
    }
  });
}

async function postHtml(baseUrl, federation, meetCode, tourney, sex) {
  return new Promise(async function (resolve, reject) {
    let html = '';
    //console.log('trying to get ' + url);

    try {
      const requestBody = `${encodeURI('CODICAM')}=${encodeURI(meetCode)}&${encodeURI('FEDECAM')}=${encodeURI(federation)}&${encodeURI('TORNEIO')}=${encodeURI(tourney)}&${encodeURI('SEXO')}=${encodeURI(sex)}`;

      const options = {
        hostname: 'www.powerlifting-ipf.com.br',
        port: 443,
        path: '/paginas/resultados.php',
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(requestBody),
          'User-Agent': 'Node/18.19.1'
        },
      };

      let req = https.request(options, function (res) {
        res.setEncoding('utf8');

        let responseBody = '';

        // Build JSON string from response chunks.
        res.on('data', (chunk) => (responseBody = responseBody + chunk));
        res.on('end', function () {
          res.statusCode !== 200 ? resolve('') : resolve(responseBody);
          return;
        });
      });

      req.write(requestBody);
      req.end();
      req.on('error', function (e) {
        reject(e);
      });
    } catch (e) {
      resolve('');
      return;
    }
  });
}

async function getMeetEventsInfo(meetUrl, baseUrl, meetCode, federation) {
  // clears the output folder
  utils.clearAndRecreateFolder(htmlFolder);

  let meetEventsInfo = [];

  // there PROBABLY aren't more than 10 tourneys in the same meet, so I'll just set a simple 'for' to save time
  for (let i = 0; i < 10; i++) {
    let femaleUrl = meetUrl + '&SEXO=F&TORNEIO=' + i;
    let maleUrl = meetUrl + '&SEXO=M&TORNEIO=' + i;

    let femaleHtml = await getHtml(femaleUrl);
    let maleHtml = await getHtml(maleUrl);

    if (usePost) {
      femaleHtml = await postHtml(baseUrl, federation, meetCode, i, 'F');
      maleHtml = await postHtml(baseUrl, federation, meetCode, i, 'M');
    }

    let femaleExists = isValidResultsPage(femaleHtml);
    let maleExists = isValidResultsPage(maleHtml);

    // If neither exists, this tourney does not exist. We stop:
    if (!femaleExists && !maleExists) {
      console.log('All tourneys found for this meet.');
      break;
    }
    if (femaleExists) {
      console.log('Found female results for tourney ' + i);
      let femaleFilename = 'T' + i + 'F.html';
      meetEventsInfo.push({
        tourney: i,
        url: femaleUrl,
        filename: femaleFilename,
        sex: 'F',
        event: utils.defineEventFromHtml(femaleHtml),
      });
      utils.writeStringToFile(femaleHtml, htmlFolder + '/' + femaleFilename);
    }
    if (maleExists) {
      console.log('Found male results for tourney ' + i);
      let maleFilename = 'T' + i + 'M.html';
      meetEventsInfo.push({
        tourney: i,
        url: maleUrl,
        filename: maleFilename,
        sex: 'M',
        event: utils.defineEventFromHtml(maleHtml),
      });
      utils.writeStringToFile(maleHtml, htmlFolder + '/' + maleFilename);
    }
  }

  return meetEventsInfo;
}

async function requestMeetHtml(federation, meetCode) {
  let meetUrl = baseUrl + '?CODICAM=' + meetCode + '&FEDECAM=' + federation;

  return await getMeetEventsInfo(meetUrl, baseUrl, meetCode, federation);
}

async function requestNewMeetHtml(federation, meetCode) {
  let meetUrl = baseUrl + '?CODICAM=' + meetCode + '&FEDECAM=' + federation;
  
  return await getMeetEventsInfo(meetUrl, baseUrl, meetCode, federation);
}

module.exports = { requestMeetHtml, requestNewMeetHtml };
