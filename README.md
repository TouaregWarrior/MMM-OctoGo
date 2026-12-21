# MMM-OctoGo

A [MagicMirror²](https://magicmirror.builders/) module modified by TouaregWarrior from the original Chris Thomas (christopherpthomas)'s Octopus Energy module. This version displays daily electricity import, solar export and gas usage and costs for Octopus Energy customers, including the Octopus Go overnight cheap-rate window.

## Example

![Screenshot](MMM-OctoGo.png)

## Features

- Compact weekday rows with separately aligned readings and prices and small grey kWh labels.

- Daily electricity usage and estimated costs, including standing charges.
- Configurable overnight cheap-rate window and standard electricity rate.
- Daily solar export in kWh and estimated earnings.
- Daily gas usage and estimated costs, including standing charges.
- Configurable cost-based colour thresholds and historical display period.
- Optional last-update timestamp.

## Requirements

- MagicMirror².
- Node.js 20 or newer. No external npm dependencies.
- An Octopus Energy electricity and/or gas account and compatible smart metering.
- Personal Octopus Energy API credentials and relevant meter identifiers.
- Internet access.

## Installation

Run the following commands to install the module:

```shell
cd ~/MagicMirror/modules
git clone https://github.com/TouaregWarrior/MMM-OctoGo.git
```

Configure the module as described below, then restart MagicMirror².

## Updating

```shell
cd ~/MagicMirror/modules/MMM-OctoGo
git pull
```

Restart MagicMirror² (if using PM2, run `pm2 restart MagicMirror`).

## Configuration

Sign in to your Octopus Energy account and locate API Access (previously under Menu → My Account → Personal Details). Obtain your API key, electricity MPAN and meter serial, and gas MPRN and meter serial as applicable. For solar export, use the corresponding export MPAN and meter serial rather than assuming they match the import identifiers.

Keep your API key and meter identifiers private. Do not publish your populated configuration file.

Add the following configuration block to the modules array in `config/config.js`. Replace the placeholders with your own details. The tariff figures are examples, not current prices; use the rates appropriate to your account and VAT configuration.

```js
{
  module: 'MMM-OctoGo',
  position: 'bottom_right',
  header: 'Octopus Energy',
  config: {
    elecApiUrl: 'https://api.octopus.energy/v1/electricity-meter-points/[ELECTRIC-MPAN]/meters/[METER_SERIAL]/consumption/',
    elecExpApiUrl: 'https://api.octopus.energy/v1/electricity-meter-points/[EXPORT-MPAN]/meters/[EXPORT-SERIAL]/consumption/?group_by=day',
    gasApiUrl: 'https://api.octopus.energy/v1/gas-meter-points/[GAS-MPRN]/meters/[GAS-SERIAL]/consumption/?group_by=day',
    api_key: '[YOUR-API-KEY]',
    displayDays: 7,
    showDate: false,
    width: "450px",

    vatRate: 0.05,

    cheapStartTime: "00:30",
    cheapEndTime: "05:30",
    cheapElecRate: 0.0850,

    elecMedium: 1.00,
    elecHigh: 2.00,
    elecCostKWH: 0.1372,
    elecCostSC: 0.25,

    gasMedium: 1.00,
    gasHigh: 2.00,
    gasCostKWH: 0.0331,
    gasCostSC: 0.168,

    decimalPlaces: 1,
    showUpdateTime: true,
    updateInterval: 60000*60,
    retryDelay: 5000,
    animationSpeed: 2000,
  }
},
```

## Configuration Options

Rates and standing charges are expressed in pounds (£), not pence. Medium and high thresholds represent daily monetary costs, not kWh. The header is a MagicMirror module-level setting, outside `config`.

| **Option** | **Default** | **Description** |
| --- | --- | --- |
| `elecApiUrl` | Empty string | Electricity import consumption endpoint. |
| `elecExpApiUrl` | Empty string | Electricity export consumption endpoint; use the export MPAN and meter serial. |
| `gasApiUrl` | Empty string | Gas consumption endpoint. |
| `api_key` | Empty string | Personal Octopus Energy API key. |
| `header` | Unset | Set the module title, e.g. Octopus Energy. |
| `width` | `"450px"` | Width of the header and readings. Accepts a pixel string or number, e.g. `"420px"` or `420`. The table scales down to fit a narrower column. |
| `showDate` | `false` | Show dates alongside weekdays. Useful for more than seven days. |
| `displayDays` | `7` | The number of days of historical energy usage to display |
| `vatRate` | `0.05` | Government fuel VAT rate |
| `cheapStartTime` | ` "00:30"` | Cheap Electric rate start time |
| `cheapEndTime` | ` "05:30"` |  Cheap Electric rate end time  |
| `cheapElecRate` | `0.08` | Cost per kWh in pounds |
| `elecMedium` | `1.50` | Amount in £ and pence over this amount will be displayed in Orange |
| `elecHigh` | `3.00` | Amount in £ and pence over this amount will be displayed in Red |
| `elecCostKWH` | `0.2698` | cost per kWh in pounds |
| `elecCostSC` | `0.5492` | daily standing charge in pounds |
| `gasMedium` | `1.50` | Amount in £ and pence over this amount will be displayed in Orange |
| `gasHigh` | `3.00` | Amount in £ and pence over this amount will be displayed in Red |
| `gasCostKWH` | `0.0608` | cost per kWh in pounds |
| `gasCostSC` | `0.2949` | daily standing charge in pounds |
| `decimalPlaces` | `2` | round all kWh values to this number of decimal places |
| `showUpdateTime` | `true` | true or false, to display the time the energy usage figures were last updated |
| `updateInterval` | `60000\*60` | delay between refreshing energy usage via the API, in milliseconds (1 hour, or 60 * 60 seconds) |
| `retryDelay` | `5000` | delay between failing to get a valid result from the API and trying again in milliseconds (5 seconds) |
| `animationSpeed` | `2000` | fade in/out speed in milliseconds (2 seconds) |


| `elecExpMedium` | `0.50` | Medium export earnings threshold (£). |
| `elecExpHigh` | `1.00` | High export earnings threshold (£). |
| `elecExpCostKWH` | `0.15` | Export earnings per kWh (£). |
| `elecExpCostSC` | `0` | Daily export adjustment (£). |
| `gasConsumptionUnit` | `"m3"` | Gas API reading unit; use `"kWh"` if already converted. |
| `gasCalorificValue` | `39.2` | Calorific value used for gas volume conversion. |

## Notifications

No public module notifications. Internal socket messages carry subscriptions and readings.

## Development

Run `npm test` for offline tariff and rendering regression tests.

## Data Sources

The module uses the [Octopus Energy customer API](https://developer.octopus.energy/) to retrieve consumption data. Figures are estimates based on configured rates and available readings, not a replacement for your supplier's bill. Readings may be delayed.

## Troubleshooting

| Issue | Suggested action |
| --- | --- |
| No readings | Check internet access, API key, meter identifiers and endpoint URLs. |
| Export readings missing | Check that the export endpoint uses the correct export meter details. |
| Unexpected costs | Check tariff rates, standing charges, VAT settings and cheap-rate times. |
| Unexpected colours | Check that thresholds are expressed in pounds rather than kWh. |
| Module does not load | Check the module directory and configuration syntax, then restart MagicMirror². |

## Disclaimer

This independent module is unofficial and is not affiliated with or endorsed by Octopus Energy. It is supplied as-is, without warranties expressed or implied.

## Support

If you find this module useful, please consider buying me a coffee to support its continued development.

All my MagicMirror modules are developed and maintained in my spare time. Your support is greatly appreciated.

[![Buy Me a Coffee](https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png)](https://buymeacoffee.com/touaregwarrior)

## License

[MIT](LICENSE)

## Changelog

[Release history](CHANGELOG.md)
