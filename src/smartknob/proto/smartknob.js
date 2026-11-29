/*eslint-disable block-scoped-var, id-length, no-control-regex, no-magic-numbers, no-mixed-operators, no-prototype-builtins, no-redeclare, no-shadow, no-var, sort-vars, default-case, jsdoc/require-param*/
import $protobuf from "protobufjs/minimal.js";

// Common aliases
const $Reader = $protobuf.Reader, $Writer = $protobuf.Writer, $util = $protobuf.util;
const $Object = $util.global.Object, $undefined = $util.global.undefined, $Error = $util.global.Error, $RangeError = $util.global.RangeError, $TypeError = $util.global.TypeError, $Number = $util.global.Number, $String = $util.global.String, $isFinite = $util.global.isFinite, $Array = $util.global.Array, $Boolean = $util.global.Boolean;

// Exported root namespace
const $root = $protobuf.roots["default"] || ($protobuf.roots["default"] = {});

export const PB = $root.PB = (() => {

    /**
     * Namespace PB.
     * @exports PB
     * @namespace
     */
    const PB = {};

    PB.FromSmartKnob = (function() {

        /**
         * Properties of a FromSmartKnob.
         * @typedef {Object} PB.FromSmartKnob.$Properties
         * @property {number|null} [protocolVersion] FromSmartKnob protocolVersion
         * @property {PB.Ack.$Properties|null} [ack] FromSmartKnob ack
         * @property {PB.Log.$Properties|null} [log] FromSmartKnob log
         * @property {PB.SmartKnobState.$Properties|null} [smartknobState] FromSmartKnob smartknobState
         * @property {"ack"|"log"|"smartknobState"} [payload] FromSmartKnob payload
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a FromSmartKnob.
         * @memberof PB
         * @interface IFromSmartKnob
         * @augments PB.FromSmartKnob.$Properties
         * @deprecated Use PB.FromSmartKnob.$Properties instead.
         */

        /**
         * Narrowed shape of a FromSmartKnob.
         * @typedef {{
         *   protocolVersion?: number|null;
         *   ack?: PB.Ack.$Shape|null;
         *   log?: PB.Log.$Shape|null;
         *   smartknobState?: PB.SmartKnobState.$Shape|null;
         *   $unknowns?: Array.<Uint8Array>;
         * } & (
         *   ({ payload?: undefined; ack?: null; log?: null; smartknobState?: null }|{ payload?: "ack"; ack: PB.Ack.$Shape; log?: null; smartknobState?: null }|{ payload?: "log"; ack?: null; log: PB.Log.$Shape; smartknobState?: null }|{ payload?: "smartknobState"; ack?: null; log?: null; smartknobState: PB.SmartKnobState.$Shape })
         * )} PB.FromSmartKnob.$Shape
         */

        /**
         * Constructs a new FromSmartKnob.
         * @memberof PB
         * @classdesc Represents a FromSmartKnob.
         * @constructor
         * @param {PB.FromSmartKnob.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const FromSmartKnob = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * FromSmartKnob protocolVersion.
         * @member {number} protocolVersion
         * @memberof PB.FromSmartKnob
         * @instance
         */
        FromSmartKnob.prototype.protocolVersion = 0;

        /**
         * FromSmartKnob ack.
         * @member {PB.Ack.$Properties|null|undefined} ack
         * @memberof PB.FromSmartKnob
         * @instance
         */
        FromSmartKnob.prototype.ack = null;

        /**
         * FromSmartKnob log.
         * @member {PB.Log.$Properties|null|undefined} log
         * @memberof PB.FromSmartKnob
         * @instance
         */
        FromSmartKnob.prototype.log = null;

        /**
         * FromSmartKnob smartknobState.
         * @member {PB.SmartKnobState.$Properties|null|undefined} smartknobState
         * @memberof PB.FromSmartKnob
         * @instance
         */
        FromSmartKnob.prototype.smartknobState = null;

        // OneOf field names bound to virtual getters and setters
        let $oneOfFields;

        /**
         * FromSmartKnob payload.
         * @member {"ack"|"log"|"smartknobState"|undefined} payload
         * @memberof PB.FromSmartKnob
         * @instance
         */
        $Object.defineProperty(FromSmartKnob.prototype, "payload", {
            get: $util.oneOfGetter($oneOfFields = ["ack", "log", "smartknobState"]),
            set: $util.oneOfSetter($oneOfFields)
        });

        /**
         * Encodes the specified FromSmartKnob message. Does not implicitly {@link PB.FromSmartKnob.verify|verify} messages.
         * @function encode
         * @memberof PB.FromSmartKnob
         * @static
         * @param {PB.FromSmartKnob.$Properties} message FromSmartKnob message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        FromSmartKnob.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.protocolVersion != null && $Object.hasOwnProperty.call(message, "protocolVersion") && message.protocolVersion !== 0)
                writer.uint32(/* id 1, wireType 0 =*/8).uint32(message.protocolVersion);
            if (message.ack != null && $Object.hasOwnProperty.call(message, "ack"))
                $root.PB.Ack.encode(message.ack, writer.uint32(/* id 2, wireType 2 =*/18).fork(), _depth + 1).ldelim();
            if (message.log != null && $Object.hasOwnProperty.call(message, "log"))
                $root.PB.Log.encode(message.log, writer.uint32(/* id 3, wireType 2 =*/26).fork(), _depth + 1).ldelim();
            if (message.smartknobState != null && $Object.hasOwnProperty.call(message, "smartknobState"))
                $root.PB.SmartKnobState.encode(message.smartknobState, writer.uint32(/* id 4, wireType 2 =*/34).fork(), _depth + 1).ldelim();
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a FromSmartKnob message from the specified reader or buffer.
         * @function decode
         * @memberof PB.FromSmartKnob
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.FromSmartKnob & PB.FromSmartKnob.$Shape} FromSmartKnob
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        FromSmartKnob.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.FromSmartKnob();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.uint32())
                            message.protocolVersion = value;
                        else
                            delete message.protocolVersion;
                        continue;
                    }
                case 2: {
                        if (wireType !== 2)
                            break;
                        message.ack = $root.PB.Ack.decode(reader, reader.size(), $undefined, _depth + 1, message.ack);
                        message.payload = "ack";
                        continue;
                    }
                case 3: {
                        if (wireType !== 2)
                            break;
                        message.log = $root.PB.Log.decode(reader, reader.size(), $undefined, _depth + 1, message.log);
                        message.payload = "log";
                        continue;
                    }
                case 4: {
                        if (wireType !== 2)
                            break;
                        message.smartknobState = $root.PB.SmartKnobState.decode(reader, reader.size(), $undefined, _depth + 1, message.smartknobState);
                        message.payload = "smartknobState";
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a FromSmartKnob message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.FromSmartKnob
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.FromSmartKnob} FromSmartKnob
         */
        FromSmartKnob.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.FromSmartKnob)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.FromSmartKnob: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.FromSmartKnob();
            if (object.protocolVersion != null)
                if ($Number(object.protocolVersion) !== 0)
                    message.protocolVersion = object.protocolVersion >>> 0;
            if (object.ack != null) {
                if (!$util.isObject(object.ack))
                    throw $TypeError(".PB.FromSmartKnob.ack: object expected");
                message.ack = $root.PB.Ack.fromObject(object.ack, _depth + 1);
            }
            if (object.log != null) {
                if (!$util.isObject(object.log))
                    throw $TypeError(".PB.FromSmartKnob.log: object expected");
                message.log = $root.PB.Log.fromObject(object.log, _depth + 1);
            }
            if (object.smartknobState != null) {
                if (!$util.isObject(object.smartknobState))
                    throw $TypeError(".PB.FromSmartKnob.smartknobState: object expected");
                message.smartknobState = $root.PB.SmartKnobState.fromObject(object.smartknobState, _depth + 1);
            }
            return message;
        };

        /**
         * Creates a plain object from a FromSmartKnob message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.FromSmartKnob
         * @static
         * @param {PB.FromSmartKnob} message FromSmartKnob
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        FromSmartKnob.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.defaults)
                object.protocolVersion = 0;
            if (message.protocolVersion != null && $Object.hasOwnProperty.call(message, "protocolVersion"))
                object.protocolVersion = message.protocolVersion;
            if (message.ack != null && $Object.hasOwnProperty.call(message, "ack")) {
                object.ack = $root.PB.Ack.toObject(message.ack, options, _depth + 1);
                if (options.oneofs)
                    object.payload = "ack";
            }
            if (message.log != null && $Object.hasOwnProperty.call(message, "log")) {
                object.log = $root.PB.Log.toObject(message.log, options, _depth + 1);
                if (options.oneofs)
                    object.payload = "log";
            }
            if (message.smartknobState != null && $Object.hasOwnProperty.call(message, "smartknobState")) {
                object.smartknobState = $root.PB.SmartKnobState.toObject(message.smartknobState, options, _depth + 1);
                if (options.oneofs)
                    object.payload = "smartknobState";
            }
            return object;
        };

        /**
         * Converts this FromSmartKnob to JSON.
         * @function toJSON
         * @memberof PB.FromSmartKnob
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        FromSmartKnob.prototype.toJSON = function() {
            return FromSmartKnob.toObject(this, $protobuf.util.toJSONOptions);
        };

        return FromSmartKnob;
    })();

    PB.ToSmartknob = (function() {

        /**
         * Properties of a ToSmartknob.
         * @typedef {Object} PB.ToSmartknob.$Properties
         * @property {number|null} [protocolVersion] ToSmartknob protocolVersion
         * @property {number|null} [nonce] ToSmartknob nonce
         * @property {PB.RequestState.$Properties|null} [requestState] ToSmartknob requestState
         * @property {PB.SmartKnobConfig.$Properties|null} [smartknobConfig] ToSmartknob smartknobConfig
         * @property {"requestState"|"smartknobConfig"} [payload] ToSmartknob payload
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a ToSmartknob.
         * @memberof PB
         * @interface IToSmartknob
         * @augments PB.ToSmartknob.$Properties
         * @deprecated Use PB.ToSmartknob.$Properties instead.
         */

        /**
         * Narrowed shape of a ToSmartknob.
         * @typedef {{
         *   protocolVersion?: number|null;
         *   nonce?: number|null;
         *   requestState?: PB.RequestState.$Shape|null;
         *   smartknobConfig?: PB.SmartKnobConfig.$Shape|null;
         *   $unknowns?: Array.<Uint8Array>;
         * } & (
         *   ({ payload?: undefined; requestState?: null; smartknobConfig?: null }|{ payload?: "requestState"; requestState: PB.RequestState.$Shape; smartknobConfig?: null }|{ payload?: "smartknobConfig"; requestState?: null; smartknobConfig: PB.SmartKnobConfig.$Shape })
         * )} PB.ToSmartknob.$Shape
         */

        /**
         * Constructs a new ToSmartknob.
         * @memberof PB
         * @classdesc Represents a ToSmartknob.
         * @constructor
         * @param {PB.ToSmartknob.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const ToSmartknob = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * ToSmartknob protocolVersion.
         * @member {number} protocolVersion
         * @memberof PB.ToSmartknob
         * @instance
         */
        ToSmartknob.prototype.protocolVersion = 0;

        /**
         * ToSmartknob nonce.
         * @member {number} nonce
         * @memberof PB.ToSmartknob
         * @instance
         */
        ToSmartknob.prototype.nonce = 0;

        /**
         * ToSmartknob requestState.
         * @member {PB.RequestState.$Properties|null|undefined} requestState
         * @memberof PB.ToSmartknob
         * @instance
         */
        ToSmartknob.prototype.requestState = null;

        /**
         * ToSmartknob smartknobConfig.
         * @member {PB.SmartKnobConfig.$Properties|null|undefined} smartknobConfig
         * @memberof PB.ToSmartknob
         * @instance
         */
        ToSmartknob.prototype.smartknobConfig = null;

        // OneOf field names bound to virtual getters and setters
        let $oneOfFields;

        /**
         * ToSmartknob payload.
         * @member {"requestState"|"smartknobConfig"|undefined} payload
         * @memberof PB.ToSmartknob
         * @instance
         */
        $Object.defineProperty(ToSmartknob.prototype, "payload", {
            get: $util.oneOfGetter($oneOfFields = ["requestState", "smartknobConfig"]),
            set: $util.oneOfSetter($oneOfFields)
        });

        /**
         * Encodes the specified ToSmartknob message. Does not implicitly {@link PB.ToSmartknob.verify|verify} messages.
         * @function encode
         * @memberof PB.ToSmartknob
         * @static
         * @param {PB.ToSmartknob.$Properties} message ToSmartknob message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ToSmartknob.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.protocolVersion != null && $Object.hasOwnProperty.call(message, "protocolVersion") && message.protocolVersion !== 0)
                writer.uint32(/* id 1, wireType 0 =*/8).uint32(message.protocolVersion);
            if (message.nonce != null && $Object.hasOwnProperty.call(message, "nonce") && message.nonce !== 0)
                writer.uint32(/* id 2, wireType 0 =*/16).uint32(message.nonce);
            if (message.requestState != null && $Object.hasOwnProperty.call(message, "requestState"))
                $root.PB.RequestState.encode(message.requestState, writer.uint32(/* id 3, wireType 2 =*/26).fork(), _depth + 1).ldelim();
            if (message.smartknobConfig != null && $Object.hasOwnProperty.call(message, "smartknobConfig"))
                $root.PB.SmartKnobConfig.encode(message.smartknobConfig, writer.uint32(/* id 4, wireType 2 =*/34).fork(), _depth + 1).ldelim();
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a ToSmartknob message from the specified reader or buffer.
         * @function decode
         * @memberof PB.ToSmartknob
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.ToSmartknob & PB.ToSmartknob.$Shape} ToSmartknob
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ToSmartknob.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.ToSmartknob();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.uint32())
                            message.protocolVersion = value;
                        else
                            delete message.protocolVersion;
                        continue;
                    }
                case 2: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.uint32())
                            message.nonce = value;
                        else
                            delete message.nonce;
                        continue;
                    }
                case 3: {
                        if (wireType !== 2)
                            break;
                        message.requestState = $root.PB.RequestState.decode(reader, reader.size(), $undefined, _depth + 1, message.requestState);
                        message.payload = "requestState";
                        continue;
                    }
                case 4: {
                        if (wireType !== 2)
                            break;
                        message.smartknobConfig = $root.PB.SmartKnobConfig.decode(reader, reader.size(), $undefined, _depth + 1, message.smartknobConfig);
                        message.payload = "smartknobConfig";
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a ToSmartknob message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.ToSmartknob
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.ToSmartknob} ToSmartknob
         */
        ToSmartknob.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.ToSmartknob)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.ToSmartknob: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.ToSmartknob();
            if (object.protocolVersion != null)
                if ($Number(object.protocolVersion) !== 0)
                    message.protocolVersion = object.protocolVersion >>> 0;
            if (object.nonce != null)
                if ($Number(object.nonce) !== 0)
                    message.nonce = object.nonce >>> 0;
            if (object.requestState != null) {
                if (!$util.isObject(object.requestState))
                    throw $TypeError(".PB.ToSmartknob.requestState: object expected");
                message.requestState = $root.PB.RequestState.fromObject(object.requestState, _depth + 1);
            }
            if (object.smartknobConfig != null) {
                if (!$util.isObject(object.smartknobConfig))
                    throw $TypeError(".PB.ToSmartknob.smartknobConfig: object expected");
                message.smartknobConfig = $root.PB.SmartKnobConfig.fromObject(object.smartknobConfig, _depth + 1);
            }
            return message;
        };

        /**
         * Creates a plain object from a ToSmartknob message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.ToSmartknob
         * @static
         * @param {PB.ToSmartknob} message ToSmartknob
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        ToSmartknob.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                object.protocolVersion = 0;
                object.nonce = 0;
            }
            if (message.protocolVersion != null && $Object.hasOwnProperty.call(message, "protocolVersion"))
                object.protocolVersion = message.protocolVersion;
            if (message.nonce != null && $Object.hasOwnProperty.call(message, "nonce"))
                object.nonce = message.nonce;
            if (message.requestState != null && $Object.hasOwnProperty.call(message, "requestState")) {
                object.requestState = $root.PB.RequestState.toObject(message.requestState, options, _depth + 1);
                if (options.oneofs)
                    object.payload = "requestState";
            }
            if (message.smartknobConfig != null && $Object.hasOwnProperty.call(message, "smartknobConfig")) {
                object.smartknobConfig = $root.PB.SmartKnobConfig.toObject(message.smartknobConfig, options, _depth + 1);
                if (options.oneofs)
                    object.payload = "smartknobConfig";
            }
            return object;
        };

        /**
         * Converts this ToSmartknob to JSON.
         * @function toJSON
         * @memberof PB.ToSmartknob
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        ToSmartknob.prototype.toJSON = function() {
            return ToSmartknob.toObject(this, $protobuf.util.toJSONOptions);
        };

        return ToSmartknob;
    })();

    PB.Ack = (function() {

        /**
         * Properties of an Ack.
         * @typedef {Object} PB.Ack.$Properties
         * @property {number|null} [nonce] Ack nonce
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of an Ack.
         * @memberof PB
         * @interface IAck
         * @augments PB.Ack.$Properties
         * @deprecated Use PB.Ack.$Properties instead.
         */

        /**
         * Shape of an Ack.
         * @typedef {PB.Ack.$Properties} PB.Ack.$Shape
         */

        /**
         * Constructs a new Ack.
         * @memberof PB
         * @classdesc Lets the host know that a ToSmartknob message was received and should not be retried.
         * @constructor
         * @param {PB.Ack.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const Ack = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * Ack nonce.
         * @member {number} nonce
         * @memberof PB.Ack
         * @instance
         */
        Ack.prototype.nonce = 0;

        /**
         * Encodes the specified Ack message. Does not implicitly {@link PB.Ack.verify|verify} messages.
         * @function encode
         * @memberof PB.Ack
         * @static
         * @param {PB.Ack.$Properties} message Ack message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        Ack.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.nonce != null && $Object.hasOwnProperty.call(message, "nonce") && message.nonce !== 0)
                writer.uint32(/* id 1, wireType 0 =*/8).uint32(message.nonce);
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes an Ack message from the specified reader or buffer.
         * @function decode
         * @memberof PB.Ack
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.Ack & PB.Ack.$Shape} Ack
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        Ack.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.Ack();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.uint32())
                            message.nonce = value;
                        else
                            delete message.nonce;
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates an Ack message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.Ack
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.Ack} Ack
         */
        Ack.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.Ack)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.Ack: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.Ack();
            if (object.nonce != null)
                if ($Number(object.nonce) !== 0)
                    message.nonce = object.nonce >>> 0;
            return message;
        };

        /**
         * Creates a plain object from an Ack message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.Ack
         * @static
         * @param {PB.Ack} message Ack
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        Ack.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.defaults)
                object.nonce = 0;
            if (message.nonce != null && $Object.hasOwnProperty.call(message, "nonce"))
                object.nonce = message.nonce;
            return object;
        };

        /**
         * Converts this Ack to JSON.
         * @function toJSON
         * @memberof PB.Ack
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        Ack.prototype.toJSON = function() {
            return Ack.toObject(this, $protobuf.util.toJSONOptions);
        };

        return Ack;
    })();

    PB.Log = (function() {

        /**
         * Properties of a Log.
         * @typedef {Object} PB.Log.$Properties
         * @property {string|null} [msg] Log msg
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a Log.
         * @memberof PB
         * @interface ILog
         * @augments PB.Log.$Properties
         * @deprecated Use PB.Log.$Properties instead.
         */

        /**
         * Shape of a Log.
         * @typedef {PB.Log.$Properties} PB.Log.$Shape
         */

        /**
         * Constructs a new Log.
         * @memberof PB
         * @classdesc Represents a Log.
         * @constructor
         * @param {PB.Log.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const Log = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * Log msg.
         * @member {string} msg
         * @memberof PB.Log
         * @instance
         */
        Log.prototype.msg = "";

        /**
         * Encodes the specified Log message. Does not implicitly {@link PB.Log.verify|verify} messages.
         * @function encode
         * @memberof PB.Log
         * @static
         * @param {PB.Log.$Properties} message Log message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        Log.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.msg != null && $Object.hasOwnProperty.call(message, "msg") && message.msg !== "")
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.msg);
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a Log message from the specified reader or buffer.
         * @function decode
         * @memberof PB.Log
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.Log & PB.Log.$Shape} Log
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        Log.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.Log();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 2)
                            break;
                        if ((value = reader.stringVerify()).length)
                            message.msg = value;
                        else
                            delete message.msg;
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a Log message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.Log
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.Log} Log
         */
        Log.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.Log)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.Log: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.Log();
            if (object.msg != null)
                if (typeof object.msg !== "string" || object.msg.length)
                    message.msg = $String(object.msg);
            return message;
        };

        /**
         * Creates a plain object from a Log message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.Log
         * @static
         * @param {PB.Log} message Log
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        Log.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.defaults)
                object.msg = "";
            if (message.msg != null && $Object.hasOwnProperty.call(message, "msg"))
                object.msg = message.msg;
            return object;
        };

        /**
         * Converts this Log to JSON.
         * @function toJSON
         * @memberof PB.Log
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        Log.prototype.toJSON = function() {
            return Log.toObject(this, $protobuf.util.toJSONOptions);
        };

        return Log;
    })();

    PB.SmartKnobState = (function() {

        /**
         * Properties of a SmartKnobState.
         * @typedef {Object} PB.SmartKnobState.$Properties
         * @property {number|null} [currentPosition] Current integer position of the knob. (Detent resolution is at integer positions)
         * @property {number|null} [subPositionUnit] Current fractional position. Typically will only range from (-snap_point, snap_point)
         * since further rotation will result in the integer position changing, but may exceed
         * those values if snap_point_bias is non-zero, or if the knob is at a bound. When the
         * knob is at a bound, this value can grow endlessly as the knob is rotated further past
         * the bound.
         * 
         * When visualizing sub_position_unit, you will likely want to apply a rubber-band easing
         * function past the bounds; a sublinear relationship will help suggest that a bound has
         * been reached.
         * @property {PB.SmartKnobConfig.$Properties|null} [config] Current SmartKnobConfig in effect at the time of this State snapshot.
         * 
         * Beware that this config contains position and sub_position_unit values, not to be
         * confused with the top level current_position and sub_position_unit values in this State
         * message. The position values in the embedded config message will almost never be useful
         * to you; you probably want to be reading the top level values from the State message.
         * @property {number|null} [pressNonce] Value that changes each time the knob is pressed. Does not change when a press is released.
         * 
         * Why this press state a "nonce" rather than a simple boolean representing the current
         * "pressed" state? It makes the protocol more robust to dropped/lost State messages; if
         * the knob was pressed/released quickly and State messages happened to be dropped during
         * that time, the press would be completely lost. Using a nonce allows the host to recognize
         * that a press has taken place at some point even if the State was lost during the press
         * itself. Is this overkill? Probably, let's revisit in future protocol versions.
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a SmartKnobState.
         * @memberof PB
         * @interface ISmartKnobState
         * @augments PB.SmartKnobState.$Properties
         * @deprecated Use PB.SmartKnobState.$Properties instead.
         */

        /**
         * Shape of a SmartKnobState.
         * @typedef {PB.SmartKnobState.$Properties} PB.SmartKnobState.$Shape
         */

        /**
         * Constructs a new SmartKnobState.
         * @memberof PB
         * @classdesc Represents a SmartKnobState.
         * @constructor
         * @param {PB.SmartKnobState.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const SmartKnobState = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * Current integer position of the knob. (Detent resolution is at integer positions)
         * @member {number} currentPosition
         * @memberof PB.SmartKnobState
         * @instance
         */
        SmartKnobState.prototype.currentPosition = 0;

        /**
         * Current fractional position. Typically will only range from (-snap_point, snap_point)
         * since further rotation will result in the integer position changing, but may exceed
         * those values if snap_point_bias is non-zero, or if the knob is at a bound. When the
         * knob is at a bound, this value can grow endlessly as the knob is rotated further past
         * the bound.
         * 
         * When visualizing sub_position_unit, you will likely want to apply a rubber-band easing
         * function past the bounds; a sublinear relationship will help suggest that a bound has
         * been reached.
         * @member {number} subPositionUnit
         * @memberof PB.SmartKnobState
         * @instance
         */
        SmartKnobState.prototype.subPositionUnit = 0;

        /**
         * Current SmartKnobConfig in effect at the time of this State snapshot.
         * 
         * Beware that this config contains position and sub_position_unit values, not to be
         * confused with the top level current_position and sub_position_unit values in this State
         * message. The position values in the embedded config message will almost never be useful
         * to you; you probably want to be reading the top level values from the State message.
         * @member {PB.SmartKnobConfig.$Properties|null|undefined} config
         * @memberof PB.SmartKnobState
         * @instance
         */
        SmartKnobState.prototype.config = null;

        /**
         * Value that changes each time the knob is pressed. Does not change when a press is released.
         * 
         * Why this press state a "nonce" rather than a simple boolean representing the current
         * "pressed" state? It makes the protocol more robust to dropped/lost State messages; if
         * the knob was pressed/released quickly and State messages happened to be dropped during
         * that time, the press would be completely lost. Using a nonce allows the host to recognize
         * that a press has taken place at some point even if the State was lost during the press
         * itself. Is this overkill? Probably, let's revisit in future protocol versions.
         * @member {number} pressNonce
         * @memberof PB.SmartKnobState
         * @instance
         */
        SmartKnobState.prototype.pressNonce = 0;

        /**
         * Encodes the specified SmartKnobState message. Does not implicitly {@link PB.SmartKnobState.verify|verify} messages.
         * @function encode
         * @memberof PB.SmartKnobState
         * @static
         * @param {PB.SmartKnobState.$Properties} message SmartKnobState message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        SmartKnobState.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.currentPosition != null && $Object.hasOwnProperty.call(message, "currentPosition") && message.currentPosition !== 0)
                writer.uint32(/* id 1, wireType 0 =*/8).int32(message.currentPosition);
            if (message.subPositionUnit != null && $Object.hasOwnProperty.call(message, "subPositionUnit") && !$Object.is(message.subPositionUnit, 0))
                writer.uint32(/* id 2, wireType 5 =*/21).float(message.subPositionUnit);
            if (message.config != null && $Object.hasOwnProperty.call(message, "config"))
                $root.PB.SmartKnobConfig.encode(message.config, writer.uint32(/* id 3, wireType 2 =*/26).fork(), _depth + 1).ldelim();
            if (message.pressNonce != null && $Object.hasOwnProperty.call(message, "pressNonce") && message.pressNonce !== 0)
                writer.uint32(/* id 4, wireType 0 =*/32).uint32(message.pressNonce);
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a SmartKnobState message from the specified reader or buffer.
         * @function decode
         * @memberof PB.SmartKnobState
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.SmartKnobState & PB.SmartKnobState.$Shape} SmartKnobState
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        SmartKnobState.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.SmartKnobState();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.int32())
                            message.currentPosition = value;
                        else
                            delete message.currentPosition;
                        continue;
                    }
                case 2: {
                        if (wireType !== 5)
                            break;
                        if (!$Object.is(value = reader.float(), 0))
                            message.subPositionUnit = value;
                        else
                            delete message.subPositionUnit;
                        continue;
                    }
                case 3: {
                        if (wireType !== 2)
                            break;
                        message.config = $root.PB.SmartKnobConfig.decode(reader, reader.size(), $undefined, _depth + 1, message.config);
                        continue;
                    }
                case 4: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.uint32())
                            message.pressNonce = value;
                        else
                            delete message.pressNonce;
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a SmartKnobState message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.SmartKnobState
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.SmartKnobState} SmartKnobState
         */
        SmartKnobState.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.SmartKnobState)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.SmartKnobState: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.SmartKnobState();
            if (object.currentPosition != null)
                if ($Number(object.currentPosition) !== 0)
                    message.currentPosition = object.currentPosition | 0;
            if (object.subPositionUnit != null)
                if (!$Object.is($Number(object.subPositionUnit), 0))
                    message.subPositionUnit = $Number(object.subPositionUnit);
            if (object.config != null) {
                if (!$util.isObject(object.config))
                    throw $TypeError(".PB.SmartKnobState.config: object expected");
                message.config = $root.PB.SmartKnobConfig.fromObject(object.config, _depth + 1);
            }
            if (object.pressNonce != null)
                if ($Number(object.pressNonce) !== 0)
                    message.pressNonce = object.pressNonce >>> 0;
            return message;
        };

        /**
         * Creates a plain object from a SmartKnobState message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.SmartKnobState
         * @static
         * @param {PB.SmartKnobState} message SmartKnobState
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        SmartKnobState.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                object.currentPosition = 0;
                object.subPositionUnit = 0;
                object.config = null;
                object.pressNonce = 0;
            }
            if (message.currentPosition != null && $Object.hasOwnProperty.call(message, "currentPosition"))
                object.currentPosition = message.currentPosition;
            if (message.subPositionUnit != null && $Object.hasOwnProperty.call(message, "subPositionUnit"))
                object.subPositionUnit = options.json && !$isFinite(message.subPositionUnit) ? $String(message.subPositionUnit) : message.subPositionUnit;
            if (message.config != null && $Object.hasOwnProperty.call(message, "config"))
                object.config = $root.PB.SmartKnobConfig.toObject(message.config, options, _depth + 1);
            if (message.pressNonce != null && $Object.hasOwnProperty.call(message, "pressNonce"))
                object.pressNonce = message.pressNonce;
            return object;
        };

        /**
         * Converts this SmartKnobState to JSON.
         * @function toJSON
         * @memberof PB.SmartKnobState
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        SmartKnobState.prototype.toJSON = function() {
            return SmartKnobState.toObject(this, $protobuf.util.toJSONOptions);
        };

        return SmartKnobState;
    })();

    PB.SmartKnobConfig = (function() {

        /**
         * Properties of a SmartKnobConfig.
         * @typedef {Object} PB.SmartKnobConfig.$Properties
         * @property {number|null} [position] Set the integer position.
         * 
         * Note: in order to make SmartKnobConfig apply idempotently, the current position
         * will only be set to this value when it changes compared to a previous config (and
         * NOT compared to the current state!). So by default, if you send a config position
         * of 5 and the current position is 3, the position may remain at 3 if the config
         * change to 5 was previously handled. If you need to force a position update, see
         * position_nonce.
         * @property {number|null} [subPositionUnit] Set the fractional position. Typical range: (-snap_point, snap_point).
         * 
         * Actual range is technically unbounded, but in practice this value will be compared
         * against snap_point on the next control loop, so any value beyond the snap_point will
         * generally result in an integer position change (unless position is already at a
         * limit).
         * 
         * Note: idempotency implications noted in the documentation for `position` apply here
         * as well
         * @property {number|null} [positionNonce] Position is normally only applied when it changes, but sometimes it's desirable
         * to reset the position to the same value, so a nonce change can be used to force
         * the position values to be applied as well.
         * 
         * NOTE: Must be < 256
         * @property {number|null} [minPosition] Minimum position allowed.
         * @property {number|null} [maxPosition] Maximum position allowed.
         * 
         * If this is the same as min_position, there will only be one allowed position.
         * 
         * If this is less than min_position, bounds will be disabled.
         * @property {number|null} [positionWidthRadians] The angular "width" of each position/detent, in radians.
         * @property {number|null} [detentStrengthUnit] Strength of detents to apply. Typical range: [0, 1].
         * 
         * A value of 0 disables detents.
         * 
         * Values greater than 1 are not recommended and may lead to unstable behavior.
         * @property {number|null} [endstopStrengthUnit] Strength of endstop torque to apply at min/max bounds. Typical range: [0, 1].
         * 
         * A value of 0 disables endstop torque, but does not make position unbounded, meaning
         * the knob will not try to return to the valid region. For unbounded rotation, use
         * min_position and max_position.
         * 
         * Values greater than 1 are not recommended and may lead to unstable behavior.
         * @property {number|null} [snapPoint] Fractional (sub-position) threshold where the position will increment/decrement.
         * Typical range: (0.5, 1.5).
         * 
         * This defines how hysteresis is applied to positions, which is why values >
         * @property {string|null} [text] Arbitrary 50-byte string representing this "config". This can be used to identify major
         * config/mode changes. The value will be echoed back to the host via a future State's
         * embedded config field so the host can use this value to determine the mode that was
         * in effect at the time of the State snapshot instead of having to infer it from the
         * other config fields.
         * @property {Array.<number>|null} [detentPositions] For a "magnetic" detent mode - where not all positions should have detents - this
         * specifies which positions (up to 5) have detents enabled. The knob will feel like it
         * is "magnetically" attracted to those positions, and will rotate smoothy past all
         * other positions.
         * 
         * If you want to have more than 5 magnetic detent positions, you will need to dynamically
         * update this list as the knob is rotated. A recommended approach is to always send the
         * _nearest_ 5 detent positions, and send a new Config message whenever the list of
         * positions nearest the current position (as reported via State messages) changes.
         * 
         * This approach enables effectively unbounded detent positions while keeping Config
         * bounded in size, and is resilient against tightly-packed detents with fast rotation
         * since multiple detent positions can be sent in advance; a full round-trip Config-State
         * isn't needed between each detent in order to keep up.
         * @property {number|null} [snapPointBias] Advanced feature for shifting the defined snap_point away from the center (position 0)
         * for implementing asymmetric detents. Typical value: 0 (symmetric detent force).
         * 
         * This can be used to create detents that will hold the position when carefully released,
         * but can be easily disturbed to return "home" towards position 0.
         * @property {number|null} [ledHue] Hue (0-255) for all 8 ring LEDs, if supported. Note: this will likely be replaced
         * with more configurability in a future protocol version.
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a SmartKnobConfig.
         * @memberof PB
         * @interface ISmartKnobConfig
         * @augments PB.SmartKnobConfig.$Properties
         * @deprecated Use PB.SmartKnobConfig.$Properties instead.
         */

        /**
         * Shape of a SmartKnobConfig.
         * @typedef {PB.SmartKnobConfig.$Properties} PB.SmartKnobConfig.$Shape
         */

        /**
         * Constructs a new SmartKnobConfig.
         * @memberof PB
         * @classdesc Represents a SmartKnobConfig.
         * @constructor
         * @param {PB.SmartKnobConfig.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const SmartKnobConfig = function (properties) {
            this.detentPositions = [];
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * Set the integer position.
         * 
         * Note: in order to make SmartKnobConfig apply idempotently, the current position
         * will only be set to this value when it changes compared to a previous config (and
         * NOT compared to the current state!). So by default, if you send a config position
         * of 5 and the current position is 3, the position may remain at 3 if the config
         * change to 5 was previously handled. If you need to force a position update, see
         * position_nonce.
         * @member {number} position
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.position = 0;

        /**
         * Set the fractional position. Typical range: (-snap_point, snap_point).
         * 
         * Actual range is technically unbounded, but in practice this value will be compared
         * against snap_point on the next control loop, so any value beyond the snap_point will
         * generally result in an integer position change (unless position is already at a
         * limit).
         * 
         * Note: idempotency implications noted in the documentation for `position` apply here
         * as well
         * @member {number} subPositionUnit
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.subPositionUnit = 0;

        /**
         * Position is normally only applied when it changes, but sometimes it's desirable
         * to reset the position to the same value, so a nonce change can be used to force
         * the position values to be applied as well.
         * 
         * NOTE: Must be < 256
         * @member {number} positionNonce
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.positionNonce = 0;

        /**
         * Minimum position allowed.
         * @member {number} minPosition
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.minPosition = 0;

        /**
         * Maximum position allowed.
         * 
         * If this is the same as min_position, there will only be one allowed position.
         * 
         * If this is less than min_position, bounds will be disabled.
         * @member {number} maxPosition
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.maxPosition = 0;

        /**
         * The angular "width" of each position/detent, in radians.
         * @member {number} positionWidthRadians
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.positionWidthRadians = 0;

        /**
         * Strength of detents to apply. Typical range: [0, 1].
         * 
         * A value of 0 disables detents.
         * 
         * Values greater than 1 are not recommended and may lead to unstable behavior.
         * @member {number} detentStrengthUnit
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.detentStrengthUnit = 0;

        /**
         * Strength of endstop torque to apply at min/max bounds. Typical range: [0, 1].
         * 
         * A value of 0 disables endstop torque, but does not make position unbounded, meaning
         * the knob will not try to return to the valid region. For unbounded rotation, use
         * min_position and max_position.
         * 
         * Values greater than 1 are not recommended and may lead to unstable behavior.
         * @member {number} endstopStrengthUnit
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.endstopStrengthUnit = 0;

        /**
         * Fractional (sub-position) threshold where the position will increment/decrement.
         * Typical range: (0.5, 1.5).
         * 
         * This defines how hysteresis is applied to positions, which is why values >
         * @member {number} snapPoint
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.snapPoint = 0;

        /**
         * Arbitrary 50-byte string representing this "config". This can be used to identify major
         * config/mode changes. The value will be echoed back to the host via a future State's
         * embedded config field so the host can use this value to determine the mode that was
         * in effect at the time of the State snapshot instead of having to infer it from the
         * other config fields.
         * @member {string} text
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.text = "";

        /**
         * For a "magnetic" detent mode - where not all positions should have detents - this
         * specifies which positions (up to 5) have detents enabled. The knob will feel like it
         * is "magnetically" attracted to those positions, and will rotate smoothy past all
         * other positions.
         * 
         * If you want to have more than 5 magnetic detent positions, you will need to dynamically
         * update this list as the knob is rotated. A recommended approach is to always send the
         * _nearest_ 5 detent positions, and send a new Config message whenever the list of
         * positions nearest the current position (as reported via State messages) changes.
         * 
         * This approach enables effectively unbounded detent positions while keeping Config
         * bounded in size, and is resilient against tightly-packed detents with fast rotation
         * since multiple detent positions can be sent in advance; a full round-trip Config-State
         * isn't needed between each detent in order to keep up.
         * @member {Array.<number>} detentPositions
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.detentPositions = $util.emptyArray;

        /**
         * Advanced feature for shifting the defined snap_point away from the center (position 0)
         * for implementing asymmetric detents. Typical value: 0 (symmetric detent force).
         * 
         * This can be used to create detents that will hold the position when carefully released,
         * but can be easily disturbed to return "home" towards position 0.
         * @member {number} snapPointBias
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.snapPointBias = 0;

        /**
         * Hue (0-255) for all 8 ring LEDs, if supported. Note: this will likely be replaced
         * with more configurability in a future protocol version.
         * @member {number} ledHue
         * @memberof PB.SmartKnobConfig
         * @instance
         */
        SmartKnobConfig.prototype.ledHue = 0;

        /**
         * Encodes the specified SmartKnobConfig message. Does not implicitly {@link PB.SmartKnobConfig.verify|verify} messages.
         * @function encode
         * @memberof PB.SmartKnobConfig
         * @static
         * @param {PB.SmartKnobConfig.$Properties} message SmartKnobConfig message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        SmartKnobConfig.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.position != null && $Object.hasOwnProperty.call(message, "position") && message.position !== 0)
                writer.uint32(/* id 1, wireType 0 =*/8).int32(message.position);
            if (message.subPositionUnit != null && $Object.hasOwnProperty.call(message, "subPositionUnit") && !$Object.is(message.subPositionUnit, 0))
                writer.uint32(/* id 2, wireType 5 =*/21).float(message.subPositionUnit);
            if (message.positionNonce != null && $Object.hasOwnProperty.call(message, "positionNonce") && message.positionNonce !== 0)
                writer.uint32(/* id 3, wireType 0 =*/24).uint32(message.positionNonce);
            if (message.minPosition != null && $Object.hasOwnProperty.call(message, "minPosition") && message.minPosition !== 0)
                writer.uint32(/* id 4, wireType 0 =*/32).int32(message.minPosition);
            if (message.maxPosition != null && $Object.hasOwnProperty.call(message, "maxPosition") && message.maxPosition !== 0)
                writer.uint32(/* id 5, wireType 0 =*/40).int32(message.maxPosition);
            if (message.positionWidthRadians != null && $Object.hasOwnProperty.call(message, "positionWidthRadians") && !$Object.is(message.positionWidthRadians, 0))
                writer.uint32(/* id 6, wireType 5 =*/53).float(message.positionWidthRadians);
            if (message.detentStrengthUnit != null && $Object.hasOwnProperty.call(message, "detentStrengthUnit") && !$Object.is(message.detentStrengthUnit, 0))
                writer.uint32(/* id 7, wireType 5 =*/61).float(message.detentStrengthUnit);
            if (message.endstopStrengthUnit != null && $Object.hasOwnProperty.call(message, "endstopStrengthUnit") && !$Object.is(message.endstopStrengthUnit, 0))
                writer.uint32(/* id 8, wireType 5 =*/69).float(message.endstopStrengthUnit);
            if (message.snapPoint != null && $Object.hasOwnProperty.call(message, "snapPoint") && !$Object.is(message.snapPoint, 0))
                writer.uint32(/* id 9, wireType 5 =*/77).float(message.snapPoint);
            if (message.text != null && $Object.hasOwnProperty.call(message, "text") && message.text !== "")
                writer.uint32(/* id 10, wireType 2 =*/82).string(message.text);
            if (message.detentPositions != null && message.detentPositions.length)
                writer.uint32(/* id 11, wireType 2 =*/90).int32s(message.detentPositions);
            if (message.snapPointBias != null && $Object.hasOwnProperty.call(message, "snapPointBias") && !$Object.is(message.snapPointBias, 0))
                writer.uint32(/* id 12, wireType 5 =*/101).float(message.snapPointBias);
            if (message.ledHue != null && $Object.hasOwnProperty.call(message, "ledHue") && message.ledHue !== 0)
                writer.uint32(/* id 13, wireType 0 =*/104).int32(message.ledHue);
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a SmartKnobConfig message from the specified reader or buffer.
         * @function decode
         * @memberof PB.SmartKnobConfig
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.SmartKnobConfig & PB.SmartKnobConfig.$Shape} SmartKnobConfig
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        SmartKnobConfig.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.SmartKnobConfig();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.int32())
                            message.position = value;
                        else
                            delete message.position;
                        continue;
                    }
                case 2: {
                        if (wireType !== 5)
                            break;
                        if (!$Object.is(value = reader.float(), 0))
                            message.subPositionUnit = value;
                        else
                            delete message.subPositionUnit;
                        continue;
                    }
                case 3: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.uint32())
                            message.positionNonce = value;
                        else
                            delete message.positionNonce;
                        continue;
                    }
                case 4: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.int32())
                            message.minPosition = value;
                        else
                            delete message.minPosition;
                        continue;
                    }
                case 5: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.int32())
                            message.maxPosition = value;
                        else
                            delete message.maxPosition;
                        continue;
                    }
                case 6: {
                        if (wireType !== 5)
                            break;
                        if (!$Object.is(value = reader.float(), 0))
                            message.positionWidthRadians = value;
                        else
                            delete message.positionWidthRadians;
                        continue;
                    }
                case 7: {
                        if (wireType !== 5)
                            break;
                        if (!$Object.is(value = reader.float(), 0))
                            message.detentStrengthUnit = value;
                        else
                            delete message.detentStrengthUnit;
                        continue;
                    }
                case 8: {
                        if (wireType !== 5)
                            break;
                        if (!$Object.is(value = reader.float(), 0))
                            message.endstopStrengthUnit = value;
                        else
                            delete message.endstopStrengthUnit;
                        continue;
                    }
                case 9: {
                        if (wireType !== 5)
                            break;
                        if (!$Object.is(value = reader.float(), 0))
                            message.snapPoint = value;
                        else
                            delete message.snapPoint;
                        continue;
                    }
                case 10: {
                        if (wireType !== 2)
                            break;
                        if ((value = reader.stringVerify()).length)
                            message.text = value;
                        else
                            delete message.text;
                        continue;
                    }
                case 11: {
                        if (wireType === 2) {
                            if (!(message.detentPositions && message.detentPositions.length))
                                message.detentPositions = [];
                            reader.int32s(message.detentPositions);
                            continue;
                        }
                        if (wireType !== 0)
                            break;
                        if (!(message.detentPositions && message.detentPositions.length))
                            message.detentPositions = [];
                        message.detentPositions.push(reader.int32());
                        continue;
                    }
                case 12: {
                        if (wireType !== 5)
                            break;
                        if (!$Object.is(value = reader.float(), 0))
                            message.snapPointBias = value;
                        else
                            delete message.snapPointBias;
                        continue;
                    }
                case 13: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.int32())
                            message.ledHue = value;
                        else
                            delete message.ledHue;
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a SmartKnobConfig message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.SmartKnobConfig
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.SmartKnobConfig} SmartKnobConfig
         */
        SmartKnobConfig.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.SmartKnobConfig)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.SmartKnobConfig: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.SmartKnobConfig();
            if (object.position != null)
                if ($Number(object.position) !== 0)
                    message.position = object.position | 0;
            if (object.subPositionUnit != null)
                if (!$Object.is($Number(object.subPositionUnit), 0))
                    message.subPositionUnit = $Number(object.subPositionUnit);
            if (object.positionNonce != null)
                if ($Number(object.positionNonce) !== 0)
                    message.positionNonce = object.positionNonce >>> 0;
            if (object.minPosition != null)
                if ($Number(object.minPosition) !== 0)
                    message.minPosition = object.minPosition | 0;
            if (object.maxPosition != null)
                if ($Number(object.maxPosition) !== 0)
                    message.maxPosition = object.maxPosition | 0;
            if (object.positionWidthRadians != null)
                if (!$Object.is($Number(object.positionWidthRadians), 0))
                    message.positionWidthRadians = $Number(object.positionWidthRadians);
            if (object.detentStrengthUnit != null)
                if (!$Object.is($Number(object.detentStrengthUnit), 0))
                    message.detentStrengthUnit = $Number(object.detentStrengthUnit);
            if (object.endstopStrengthUnit != null)
                if (!$Object.is($Number(object.endstopStrengthUnit), 0))
                    message.endstopStrengthUnit = $Number(object.endstopStrengthUnit);
            if (object.snapPoint != null)
                if (!$Object.is($Number(object.snapPoint), 0))
                    message.snapPoint = $Number(object.snapPoint);
            if (object.text != null)
                if (typeof object.text !== "string" || object.text.length)
                    message.text = $String(object.text);
            if (object.detentPositions) {
                if (!$Array.isArray(object.detentPositions))
                    throw $TypeError(".PB.SmartKnobConfig.detentPositions: array expected");
                message.detentPositions = $Array(object.detentPositions.length);
                for (let i = 0; i < object.detentPositions.length; ++i)
                    message.detentPositions[i] = object.detentPositions[i] | 0;
            }
            if (object.snapPointBias != null)
                if (!$Object.is($Number(object.snapPointBias), 0))
                    message.snapPointBias = $Number(object.snapPointBias);
            if (object.ledHue != null)
                if ($Number(object.ledHue) !== 0)
                    message.ledHue = object.ledHue | 0;
            return message;
        };

        /**
         * Creates a plain object from a SmartKnobConfig message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.SmartKnobConfig
         * @static
         * @param {PB.SmartKnobConfig} message SmartKnobConfig
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        SmartKnobConfig.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.arrays || options.defaults)
                object.detentPositions = [];
            if (options.defaults) {
                object.position = 0;
                object.subPositionUnit = 0;
                object.positionNonce = 0;
                object.minPosition = 0;
                object.maxPosition = 0;
                object.positionWidthRadians = 0;
                object.detentStrengthUnit = 0;
                object.endstopStrengthUnit = 0;
                object.snapPoint = 0;
                object.text = "";
                object.snapPointBias = 0;
                object.ledHue = 0;
            }
            if (message.position != null && $Object.hasOwnProperty.call(message, "position"))
                object.position = message.position;
            if (message.subPositionUnit != null && $Object.hasOwnProperty.call(message, "subPositionUnit"))
                object.subPositionUnit = options.json && !$isFinite(message.subPositionUnit) ? $String(message.subPositionUnit) : message.subPositionUnit;
            if (message.positionNonce != null && $Object.hasOwnProperty.call(message, "positionNonce"))
                object.positionNonce = message.positionNonce;
            if (message.minPosition != null && $Object.hasOwnProperty.call(message, "minPosition"))
                object.minPosition = message.minPosition;
            if (message.maxPosition != null && $Object.hasOwnProperty.call(message, "maxPosition"))
                object.maxPosition = message.maxPosition;
            if (message.positionWidthRadians != null && $Object.hasOwnProperty.call(message, "positionWidthRadians"))
                object.positionWidthRadians = options.json && !$isFinite(message.positionWidthRadians) ? $String(message.positionWidthRadians) : message.positionWidthRadians;
            if (message.detentStrengthUnit != null && $Object.hasOwnProperty.call(message, "detentStrengthUnit"))
                object.detentStrengthUnit = options.json && !$isFinite(message.detentStrengthUnit) ? $String(message.detentStrengthUnit) : message.detentStrengthUnit;
            if (message.endstopStrengthUnit != null && $Object.hasOwnProperty.call(message, "endstopStrengthUnit"))
                object.endstopStrengthUnit = options.json && !$isFinite(message.endstopStrengthUnit) ? $String(message.endstopStrengthUnit) : message.endstopStrengthUnit;
            if (message.snapPoint != null && $Object.hasOwnProperty.call(message, "snapPoint"))
                object.snapPoint = options.json && !$isFinite(message.snapPoint) ? $String(message.snapPoint) : message.snapPoint;
            if (message.text != null && $Object.hasOwnProperty.call(message, "text"))
                object.text = message.text;
            if (message.detentPositions && message.detentPositions.length) {
                object.detentPositions = $Array(message.detentPositions.length);
                for (let j = 0; j < message.detentPositions.length; ++j)
                    object.detentPositions[j] = message.detentPositions[j];
            }
            if (message.snapPointBias != null && $Object.hasOwnProperty.call(message, "snapPointBias"))
                object.snapPointBias = options.json && !$isFinite(message.snapPointBias) ? $String(message.snapPointBias) : message.snapPointBias;
            if (message.ledHue != null && $Object.hasOwnProperty.call(message, "ledHue"))
                object.ledHue = message.ledHue;
            return object;
        };

        /**
         * Converts this SmartKnobConfig to JSON.
         * @function toJSON
         * @memberof PB.SmartKnobConfig
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        SmartKnobConfig.prototype.toJSON = function() {
            return SmartKnobConfig.toObject(this, $protobuf.util.toJSONOptions);
        };

        return SmartKnobConfig;
    })();

    PB.RequestState = (function() {

        /**
         * Properties of a RequestState.
         * @typedef {Object} PB.RequestState.$Properties
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a RequestState.
         * @memberof PB
         * @interface IRequestState
         * @augments PB.RequestState.$Properties
         * @deprecated Use PB.RequestState.$Properties instead.
         */

        /**
         * Shape of a RequestState.
         * @typedef {PB.RequestState.$Properties} PB.RequestState.$Shape
         */

        /**
         * Constructs a new RequestState.
         * @memberof PB
         * @classdesc Represents a RequestState.
         * @constructor
         * @param {PB.RequestState.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const RequestState = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * Encodes the specified RequestState message. Does not implicitly {@link PB.RequestState.verify|verify} messages.
         * @function encode
         * @memberof PB.RequestState
         * @static
         * @param {PB.RequestState.$Properties} message RequestState message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        RequestState.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a RequestState message from the specified reader or buffer.
         * @function decode
         * @memberof PB.RequestState
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.RequestState & PB.RequestState.$Shape} RequestState
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        RequestState.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.RequestState();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                reader.skipType(tag & 7, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a RequestState message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.RequestState
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.RequestState} RequestState
         */
        RequestState.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.RequestState)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.RequestState: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            return new $root.PB.RequestState();
        };

        /**
         * Creates a plain object from a RequestState message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.RequestState
         * @static
         * @param {PB.RequestState} message RequestState
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        RequestState.toObject = function () {
            return {};
        };

        /**
         * Converts this RequestState to JSON.
         * @function toJSON
         * @memberof PB.RequestState
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        RequestState.prototype.toJSON = function() {
            return RequestState.toObject(this, $protobuf.util.toJSONOptions);
        };

        return RequestState;
    })();

    PB.PersistentConfiguration = (function() {

        /**
         * Properties of a PersistentConfiguration.
         * @typedef {Object} PB.PersistentConfiguration.$Properties
         * @property {number|null} [version] PersistentConfiguration version
         * @property {PB.MotorCalibration.$Properties|null} [motor] PersistentConfiguration motor
         * @property {PB.StrainCalibration.$Properties|null} [strain] PersistentConfiguration strain
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a PersistentConfiguration.
         * @memberof PB
         * @interface IPersistentConfiguration
         * @augments PB.PersistentConfiguration.$Properties
         * @deprecated Use PB.PersistentConfiguration.$Properties instead.
         */

        /**
         * Shape of a PersistentConfiguration.
         * @typedef {PB.PersistentConfiguration.$Properties} PB.PersistentConfiguration.$Shape
         */

        /**
         * Constructs a new PersistentConfiguration.
         * @memberof PB
         * @classdesc Represents a PersistentConfiguration.
         * @constructor
         * @param {PB.PersistentConfiguration.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const PersistentConfiguration = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * PersistentConfiguration version.
         * @member {number} version
         * @memberof PB.PersistentConfiguration
         * @instance
         */
        PersistentConfiguration.prototype.version = 0;

        /**
         * PersistentConfiguration motor.
         * @member {PB.MotorCalibration.$Properties|null|undefined} motor
         * @memberof PB.PersistentConfiguration
         * @instance
         */
        PersistentConfiguration.prototype.motor = null;

        /**
         * PersistentConfiguration strain.
         * @member {PB.StrainCalibration.$Properties|null|undefined} strain
         * @memberof PB.PersistentConfiguration
         * @instance
         */
        PersistentConfiguration.prototype.strain = null;

        /**
         * Encodes the specified PersistentConfiguration message. Does not implicitly {@link PB.PersistentConfiguration.verify|verify} messages.
         * @function encode
         * @memberof PB.PersistentConfiguration
         * @static
         * @param {PB.PersistentConfiguration.$Properties} message PersistentConfiguration message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        PersistentConfiguration.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.version != null && $Object.hasOwnProperty.call(message, "version") && message.version !== 0)
                writer.uint32(/* id 1, wireType 0 =*/8).uint32(message.version);
            if (message.motor != null && $Object.hasOwnProperty.call(message, "motor"))
                $root.PB.MotorCalibration.encode(message.motor, writer.uint32(/* id 2, wireType 2 =*/18).fork(), _depth + 1).ldelim();
            if (message.strain != null && $Object.hasOwnProperty.call(message, "strain"))
                $root.PB.StrainCalibration.encode(message.strain, writer.uint32(/* id 3, wireType 2 =*/26).fork(), _depth + 1).ldelim();
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a PersistentConfiguration message from the specified reader or buffer.
         * @function decode
         * @memberof PB.PersistentConfiguration
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.PersistentConfiguration & PB.PersistentConfiguration.$Shape} PersistentConfiguration
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        PersistentConfiguration.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.PersistentConfiguration();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.uint32())
                            message.version = value;
                        else
                            delete message.version;
                        continue;
                    }
                case 2: {
                        if (wireType !== 2)
                            break;
                        message.motor = $root.PB.MotorCalibration.decode(reader, reader.size(), $undefined, _depth + 1, message.motor);
                        continue;
                    }
                case 3: {
                        if (wireType !== 2)
                            break;
                        message.strain = $root.PB.StrainCalibration.decode(reader, reader.size(), $undefined, _depth + 1, message.strain);
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a PersistentConfiguration message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.PersistentConfiguration
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.PersistentConfiguration} PersistentConfiguration
         */
        PersistentConfiguration.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.PersistentConfiguration)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.PersistentConfiguration: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.PersistentConfiguration();
            if (object.version != null)
                if ($Number(object.version) !== 0)
                    message.version = object.version >>> 0;
            if (object.motor != null) {
                if (!$util.isObject(object.motor))
                    throw $TypeError(".PB.PersistentConfiguration.motor: object expected");
                message.motor = $root.PB.MotorCalibration.fromObject(object.motor, _depth + 1);
            }
            if (object.strain != null) {
                if (!$util.isObject(object.strain))
                    throw $TypeError(".PB.PersistentConfiguration.strain: object expected");
                message.strain = $root.PB.StrainCalibration.fromObject(object.strain, _depth + 1);
            }
            return message;
        };

        /**
         * Creates a plain object from a PersistentConfiguration message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.PersistentConfiguration
         * @static
         * @param {PB.PersistentConfiguration} message PersistentConfiguration
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        PersistentConfiguration.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                object.version = 0;
                object.motor = null;
                object.strain = null;
            }
            if (message.version != null && $Object.hasOwnProperty.call(message, "version"))
                object.version = message.version;
            if (message.motor != null && $Object.hasOwnProperty.call(message, "motor"))
                object.motor = $root.PB.MotorCalibration.toObject(message.motor, options, _depth + 1);
            if (message.strain != null && $Object.hasOwnProperty.call(message, "strain"))
                object.strain = $root.PB.StrainCalibration.toObject(message.strain, options, _depth + 1);
            return object;
        };

        /**
         * Converts this PersistentConfiguration to JSON.
         * @function toJSON
         * @memberof PB.PersistentConfiguration
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        PersistentConfiguration.prototype.toJSON = function() {
            return PersistentConfiguration.toObject(this, $protobuf.util.toJSONOptions);
        };

        return PersistentConfiguration;
    })();

    PB.MotorCalibration = (function() {

        /**
         * Properties of a MotorCalibration.
         * @typedef {Object} PB.MotorCalibration.$Properties
         * @property {boolean|null} [calibrated] MotorCalibration calibrated
         * @property {number|null} [zeroElectricalOffset] MotorCalibration zeroElectricalOffset
         * @property {boolean|null} [directionCw] MotorCalibration directionCw
         * @property {number|null} [polePairs] MotorCalibration polePairs
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a MotorCalibration.
         * @memberof PB
         * @interface IMotorCalibration
         * @augments PB.MotorCalibration.$Properties
         * @deprecated Use PB.MotorCalibration.$Properties instead.
         */

        /**
         * Shape of a MotorCalibration.
         * @typedef {PB.MotorCalibration.$Properties} PB.MotorCalibration.$Shape
         */

        /**
         * Constructs a new MotorCalibration.
         * @memberof PB
         * @classdesc Represents a MotorCalibration.
         * @constructor
         * @param {PB.MotorCalibration.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const MotorCalibration = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * MotorCalibration calibrated.
         * @member {boolean} calibrated
         * @memberof PB.MotorCalibration
         * @instance
         */
        MotorCalibration.prototype.calibrated = false;

        /**
         * MotorCalibration zeroElectricalOffset.
         * @member {number} zeroElectricalOffset
         * @memberof PB.MotorCalibration
         * @instance
         */
        MotorCalibration.prototype.zeroElectricalOffset = 0;

        /**
         * MotorCalibration directionCw.
         * @member {boolean} directionCw
         * @memberof PB.MotorCalibration
         * @instance
         */
        MotorCalibration.prototype.directionCw = false;

        /**
         * MotorCalibration polePairs.
         * @member {number} polePairs
         * @memberof PB.MotorCalibration
         * @instance
         */
        MotorCalibration.prototype.polePairs = 0;

        /**
         * Encodes the specified MotorCalibration message. Does not implicitly {@link PB.MotorCalibration.verify|verify} messages.
         * @function encode
         * @memberof PB.MotorCalibration
         * @static
         * @param {PB.MotorCalibration.$Properties} message MotorCalibration message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        MotorCalibration.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.calibrated != null && $Object.hasOwnProperty.call(message, "calibrated") && message.calibrated !== false)
                writer.uint32(/* id 1, wireType 0 =*/8).bool(message.calibrated);
            if (message.zeroElectricalOffset != null && $Object.hasOwnProperty.call(message, "zeroElectricalOffset") && !$Object.is(message.zeroElectricalOffset, 0))
                writer.uint32(/* id 2, wireType 5 =*/21).float(message.zeroElectricalOffset);
            if (message.directionCw != null && $Object.hasOwnProperty.call(message, "directionCw") && message.directionCw !== false)
                writer.uint32(/* id 3, wireType 0 =*/24).bool(message.directionCw);
            if (message.polePairs != null && $Object.hasOwnProperty.call(message, "polePairs") && message.polePairs !== 0)
                writer.uint32(/* id 4, wireType 0 =*/32).uint32(message.polePairs);
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a MotorCalibration message from the specified reader or buffer.
         * @function decode
         * @memberof PB.MotorCalibration
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.MotorCalibration & PB.MotorCalibration.$Shape} MotorCalibration
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        MotorCalibration.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.MotorCalibration();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.bool())
                            message.calibrated = value;
                        else
                            delete message.calibrated;
                        continue;
                    }
                case 2: {
                        if (wireType !== 5)
                            break;
                        if (!$Object.is(value = reader.float(), 0))
                            message.zeroElectricalOffset = value;
                        else
                            delete message.zeroElectricalOffset;
                        continue;
                    }
                case 3: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.bool())
                            message.directionCw = value;
                        else
                            delete message.directionCw;
                        continue;
                    }
                case 4: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.uint32())
                            message.polePairs = value;
                        else
                            delete message.polePairs;
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a MotorCalibration message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.MotorCalibration
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.MotorCalibration} MotorCalibration
         */
        MotorCalibration.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.MotorCalibration)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.MotorCalibration: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.MotorCalibration();
            if (object.calibrated != null)
                if (object.calibrated)
                    message.calibrated = $Boolean(object.calibrated);
            if (object.zeroElectricalOffset != null)
                if (!$Object.is($Number(object.zeroElectricalOffset), 0))
                    message.zeroElectricalOffset = $Number(object.zeroElectricalOffset);
            if (object.directionCw != null)
                if (object.directionCw)
                    message.directionCw = $Boolean(object.directionCw);
            if (object.polePairs != null)
                if ($Number(object.polePairs) !== 0)
                    message.polePairs = object.polePairs >>> 0;
            return message;
        };

        /**
         * Creates a plain object from a MotorCalibration message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.MotorCalibration
         * @static
         * @param {PB.MotorCalibration} message MotorCalibration
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        MotorCalibration.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                object.calibrated = false;
                object.zeroElectricalOffset = 0;
                object.directionCw = false;
                object.polePairs = 0;
            }
            if (message.calibrated != null && $Object.hasOwnProperty.call(message, "calibrated"))
                object.calibrated = message.calibrated;
            if (message.zeroElectricalOffset != null && $Object.hasOwnProperty.call(message, "zeroElectricalOffset"))
                object.zeroElectricalOffset = options.json && !$isFinite(message.zeroElectricalOffset) ? $String(message.zeroElectricalOffset) : message.zeroElectricalOffset;
            if (message.directionCw != null && $Object.hasOwnProperty.call(message, "directionCw"))
                object.directionCw = message.directionCw;
            if (message.polePairs != null && $Object.hasOwnProperty.call(message, "polePairs"))
                object.polePairs = message.polePairs;
            return object;
        };

        /**
         * Converts this MotorCalibration to JSON.
         * @function toJSON
         * @memberof PB.MotorCalibration
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        MotorCalibration.prototype.toJSON = function() {
            return MotorCalibration.toObject(this, $protobuf.util.toJSONOptions);
        };

        return MotorCalibration;
    })();

    PB.StrainCalibration = (function() {

        /**
         * Properties of a StrainCalibration.
         * @typedef {Object} PB.StrainCalibration.$Properties
         * @property {number|null} [idleValue] StrainCalibration idleValue
         * @property {number|null} [pressDelta] StrainCalibration pressDelta
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */

        /**
         * Properties of a StrainCalibration.
         * @memberof PB
         * @interface IStrainCalibration
         * @augments PB.StrainCalibration.$Properties
         * @deprecated Use PB.StrainCalibration.$Properties instead.
         */

        /**
         * Shape of a StrainCalibration.
         * @typedef {PB.StrainCalibration.$Properties} PB.StrainCalibration.$Shape
         */

        /**
         * Constructs a new StrainCalibration.
         * @memberof PB
         * @classdesc Represents a StrainCalibration.
         * @constructor
         * @param {PB.StrainCalibration.$Properties=} [properties] Properties to set
         * @property {Array.<Uint8Array>} [$unknowns] Unknown fields preserved while decoding when enabled
         */
        const StrainCalibration = function (properties) {
            if (properties)
                for (let keys = $Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        };

        /**
         * StrainCalibration idleValue.
         * @member {number} idleValue
         * @memberof PB.StrainCalibration
         * @instance
         */
        StrainCalibration.prototype.idleValue = 0;

        /**
         * StrainCalibration pressDelta.
         * @member {number} pressDelta
         * @memberof PB.StrainCalibration
         * @instance
         */
        StrainCalibration.prototype.pressDelta = 0;

        /**
         * Encodes the specified StrainCalibration message. Does not implicitly {@link PB.StrainCalibration.verify|verify} messages.
         * @function encode
         * @memberof PB.StrainCalibration
         * @static
         * @param {PB.StrainCalibration.$Properties} message StrainCalibration message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        StrainCalibration.encode = function (message, writer, _depth) {
            if (!writer)
                writer = $Writer.create();
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            if (message.idleValue != null && $Object.hasOwnProperty.call(message, "idleValue") && message.idleValue !== 0)
                writer.uint32(/* id 1, wireType 0 =*/8).int32(message.idleValue);
            if (message.pressDelta != null && $Object.hasOwnProperty.call(message, "pressDelta") && message.pressDelta !== 0)
                writer.uint32(/* id 2, wireType 0 =*/16).int32(message.pressDelta);
            if (message.$unknowns != null && $Object.hasOwnProperty.call(message, "$unknowns"))
                for (let i = 0; i < message.$unknowns.length; ++i)
                    writer.raw(message.$unknowns[i]);
            return writer;
        };

        /**
         * Decodes a StrainCalibration message from the specified reader or buffer.
         * @function decode
         * @memberof PB.StrainCalibration
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {PB.StrainCalibration & PB.StrainCalibration.$Shape} StrainCalibration
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        StrainCalibration.decode = function (reader, length, _end, _depth, _target) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $Reader.recursionLimit)
                throw $Error("max depth exceeded");
            let end, message, value;
            if (length === $undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw $RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = _target || new $root.PB.StrainCalibration();
            while (reader.pos < end) {
                let start = reader.pos;
                let tag = reader.tag();
                if (tag === _end) {
                    _end = $undefined;
                    break;
                }
                let wireType = tag & 7;
                switch (tag >>>= 3) {
                case 1: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.int32())
                            message.idleValue = value;
                        else
                            delete message.idleValue;
                        continue;
                    }
                case 2: {
                        if (wireType !== 0)
                            break;
                        if (value = reader.int32())
                            message.pressDelta = value;
                        else
                            delete message.pressDelta;
                        continue;
                    }
                }
                reader.skipType(wireType, _depth, tag);
                if (!reader.discardUnknown) {
                    $util.makeProp(message, "$unknowns", false);
                    (message.$unknowns || (message.$unknowns = [])).push(reader.raw(start, reader.pos));
                }
            }
            if (length !== $undefined) {
                if (reader.pos !== end)
                    throw $RangeError("index out of range");
                reader.len = length;
            }
            if (_end !== $undefined)
                throw $Error("missing end group");
            return message;
        };

        /**
         * Creates a StrainCalibration message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof PB.StrainCalibration
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {PB.StrainCalibration} StrainCalibration
         */
        StrainCalibration.fromObject = function (object, _depth) {
            if (object instanceof $root.PB.StrainCalibration)
                return object;
            if (!$util.isObject(object))
                throw $TypeError(".PB.StrainCalibration: object expected");
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let message = new $root.PB.StrainCalibration();
            if (object.idleValue != null)
                if ($Number(object.idleValue) !== 0)
                    message.idleValue = object.idleValue | 0;
            if (object.pressDelta != null)
                if ($Number(object.pressDelta) !== 0)
                    message.pressDelta = object.pressDelta | 0;
            return message;
        };

        /**
         * Creates a plain object from a StrainCalibration message. Also converts values to other types if specified.
         * @function toObject
         * @memberof PB.StrainCalibration
         * @static
         * @param {PB.StrainCalibration} message StrainCalibration
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        StrainCalibration.toObject = function (message, options, _depth) {
            if (!options)
                options = {};
            if (_depth === $undefined)
                _depth = 0;
            if (_depth > $util.recursionLimit)
                throw $Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                object.idleValue = 0;
                object.pressDelta = 0;
            }
            if (message.idleValue != null && $Object.hasOwnProperty.call(message, "idleValue"))
                object.idleValue = message.idleValue;
            if (message.pressDelta != null && $Object.hasOwnProperty.call(message, "pressDelta"))
                object.pressDelta = message.pressDelta;
            return object;
        };

        /**
         * Converts this StrainCalibration to JSON.
         * @function toJSON
         * @memberof PB.StrainCalibration
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        StrainCalibration.prototype.toJSON = function() {
            return StrainCalibration.toObject(this, $protobuf.util.toJSONOptions);
        };

        return StrainCalibration;
    })();

    return PB;
})();

export {
  $root as default
};
